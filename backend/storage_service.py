"""
Cloud Storage Service - Cloudflare R2 Integration
Currently MOCKED - Set R2 credentials in .env to enable real storage

Production Setup:
1. Create Cloudflare R2 bucket at https://dash.cloudflare.com/
2. Generate API token with R2 permissions
3. Add to backend/.env:
   - R2_ACCOUNT_ID=your_account_id
   - R2_ACCESS_KEY_ID=your_access_key
   - R2_SECRET_ACCESS_KEY=your_secret_key
   - R2_BUCKET_NAME=firestone-files
   - R2_PUBLIC_URL=https://your-bucket.r2.dev
"""

import os
import uuid
import base64
import hashlib
from datetime import datetime, timezone
from typing import Optional, Tuple
import logging

logger = logging.getLogger(__name__)

# Check if R2 is configured
R2_ACCOUNT_ID = os.environ.get("R2_ACCOUNT_ID")
R2_ACCESS_KEY_ID = os.environ.get("R2_ACCESS_KEY_ID")
R2_SECRET_ACCESS_KEY = os.environ.get("R2_SECRET_ACCESS_KEY")
R2_BUCKET_NAME = os.environ.get("R2_BUCKET_NAME", "firestone-files")
R2_PUBLIC_URL = os.environ.get("R2_PUBLIC_URL")

IS_R2_CONFIGURED = all([R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY])

# Try to import boto3 for S3-compatible API
try:
    import boto3
    from botocore.config import Config
    BOTO3_AVAILABLE = True
except ImportError:
    BOTO3_AVAILABLE = False
    logger.warning("boto3 not installed - R2 storage will be mocked")


class CloudStorageService:
    """
    Cloudflare R2 Storage Service
    Falls back to mock storage if R2 not configured
    """
    
    def __init__(self):
        self.is_mocked = not IS_R2_CONFIGURED or not BOTO3_AVAILABLE
        self.client = None
        
        if not self.is_mocked:
            try:
                self.client = boto3.client(
                    's3',
                    endpoint_url=f'https://{R2_ACCOUNT_ID}.r2.cloudflarestorage.com',
                    aws_access_key_id=R2_ACCESS_KEY_ID,
                    aws_secret_access_key=R2_SECRET_ACCESS_KEY,
                    config=Config(signature_version='s3v4'),
                    region_name='auto'
                )
                logger.info("Cloudflare R2 storage initialized")
            except Exception as e:
                logger.error(f"Failed to initialize R2: {e}")
                self.is_mocked = True
        
        if self.is_mocked:
            logger.info("Using MOCKED cloud storage - configure R2 for production")
    
    def _generate_file_key(self, folder: str, filename: str, contact_id: str = None) -> str:
        """Generate a unique file key/path"""
        timestamp = datetime.now(timezone.utc).strftime("%Y/%m/%d")
        unique_id = uuid.uuid4().hex[:8]
        safe_filename = "".join(c for c in filename if c.isalnum() or c in ".-_")
        
        if contact_id:
            return f"{folder}/{contact_id}/{timestamp}/{unique_id}_{safe_filename}"
        return f"{folder}/{timestamp}/{unique_id}_{safe_filename}"
    
    def _get_content_type(self, filename: str) -> str:
        """Determine content type from filename"""
        ext = filename.lower().split('.')[-1] if '.' in filename else ''
        content_types = {
            'jpg': 'image/jpeg',
            'jpeg': 'image/jpeg',
            'png': 'image/png',
            'gif': 'image/gif',
            'webp': 'image/webp',
            'pdf': 'application/pdf',
            'doc': 'application/msword',
            'docx': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
            'xls': 'application/vnd.ms-excel',
            'xlsx': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        }
        return content_types.get(ext, 'application/octet-stream')
    
    async def upload_file(
        self,
        file_data: str,  # Base64 encoded data or data URL
        filename: str,
        folder: str = "uploads",
        contact_id: str = None,
        metadata: dict = None
    ) -> Tuple[str, str, int]:
        """
        Upload a file to cloud storage
        
        Returns: (file_key, public_url, file_size)
        """
        # Parse base64 data
        if file_data.startswith('data:'):
            # Data URL format: data:image/jpeg;base64,/9j/4AAQ...
            header, encoded = file_data.split(',', 1)
        else:
            encoded = file_data
        
        # Decode
        try:
            file_bytes = base64.b64decode(encoded)
        except Exception as e:
            logger.error(f"Failed to decode base64: {e}")
            raise ValueError("Invalid file data")
        
        file_size = len(file_bytes)
        file_key = self._generate_file_key(folder, filename, contact_id)
        content_type = self._get_content_type(filename)
        
        if self.is_mocked:
            # MOCKED: Return a fake URL but store metadata
            # In production, this would upload to R2
            mock_url = f"https://mock-r2.firestone.dev/{file_key}"
            logger.info(f"[MOCKED] Would upload {file_size} bytes to {file_key}")
            return file_key, mock_url, file_size
        
        # Real R2 upload
        try:
            extra_args = {
                'ContentType': content_type,
                'CacheControl': 'public, max-age=31536000',  # 1 year cache
            }
            if metadata:
                extra_args['Metadata'] = {k: str(v) for k, v in metadata.items()}
            
            self.client.put_object(
                Bucket=R2_BUCKET_NAME,
                Key=file_key,
                Body=file_bytes,
                **extra_args
            )
            
            public_url = f"{R2_PUBLIC_URL}/{file_key}" if R2_PUBLIC_URL else f"https://{R2_BUCKET_NAME}.r2.dev/{file_key}"
            logger.info(f"Uploaded {file_size} bytes to R2: {file_key}")
            return file_key, public_url, file_size
            
        except Exception as e:
            logger.error(f"R2 upload failed: {e}")
            raise
    
    async def delete_file(self, file_key: str) -> bool:
        """Delete a file from cloud storage"""
        if self.is_mocked:
            logger.info(f"[MOCKED] Would delete {file_key}")
            return True
        
        try:
            self.client.delete_object(Bucket=R2_BUCKET_NAME, Key=file_key)
            logger.info(f"Deleted from R2: {file_key}")
            return True
        except Exception as e:
            logger.error(f"R2 delete failed: {e}")
            return False
    
    async def get_presigned_url(self, file_key: str, expires_in: int = 3600) -> str:
        """Get a presigned URL for private file access"""
        if self.is_mocked:
            return f"https://mock-r2.firestone.dev/{file_key}?token=mock"
        
        try:
            url = self.client.generate_presigned_url(
                'get_object',
                Params={'Bucket': R2_BUCKET_NAME, 'Key': file_key},
                ExpiresIn=expires_in
            )
            return url
        except Exception as e:
            logger.error(f"Failed to generate presigned URL: {e}")
            raise
    
    def get_storage_stats(self) -> dict:
        """Get storage statistics"""
        return {
            "provider": "Cloudflare R2",
            "is_mocked": self.is_mocked,
            "bucket": R2_BUCKET_NAME if not self.is_mocked else "mock-bucket",
            "status": "MOCKED - Configure R2 credentials for production" if self.is_mocked else "CONNECTED"
        }


# Singleton instance
storage_service = CloudStorageService()
