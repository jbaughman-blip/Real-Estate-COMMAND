import React from "react";
import ReactDOM from "react-dom/client";
import "@/index.css";
import App from "@/App";

// Global error handler to catch all unhandled errors
window.onerror = function(message, source, lineno, colno, error) {
  console.error('Global error:', { message, source, lineno, colno, error });
  // Show error on screen if root is empty
  const root = document.getElementById('root');
  if (root && !root.hasChildNodes()) {
    root.innerHTML = `
      <div style="padding: 20px; background: #1a1a1a; color: white; min-height: 100vh; font-family: sans-serif;">
        <h1 style="color: #E8563A;">Application Error</h1>
        <p>An error occurred while loading the application:</p>
        <pre style="background: #333; padding: 10px; border-radius: 5px; overflow: auto; font-size: 12px;">${message}\n\nSource: ${source}\nLine: ${lineno}</pre>
        <button onclick="window.location.reload()" style="margin-top: 10px; padding: 10px 20px; background: #E8563A; color: white; border: none; border-radius: 5px; cursor: pointer;">Reload Page</button>
      </div>
    `;
  }
  return false;
};

// Handle unhandled promise rejections
window.onunhandledrejection = function(event) {
  console.error('Unhandled promise rejection:', event.reason);
};

// Error Boundary for catching render errors
class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, error: null, errorInfo: null };
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }

  componentDidCatch(error, errorInfo) {
    console.error("React Error:", error, errorInfo);
    this.setState({ errorInfo });
  }

  render() {
    if (this.state.hasError) {
      return (
        <div style={{ 
          padding: '20px', 
          backgroundColor: '#1a1a1a', 
          color: 'white', 
          minHeight: '100vh',
          fontFamily: 'sans-serif'
        }}>
          <h1 style={{ color: '#E8563A' }}>Something went wrong</h1>
          <p>Please refresh the page or contact support.</p>
          <pre style={{ 
            backgroundColor: '#333', 
            padding: '10px', 
            borderRadius: '5px',
            overflow: 'auto',
            fontSize: '12px',
            maxHeight: '300px'
          }}>
            {this.state.error?.toString()}
            {this.state.errorInfo?.componentStack}
          </pre>
          <button 
            onClick={() => window.location.reload()} 
            style={{
              marginTop: '10px',
              padding: '10px 20px',
              backgroundColor: '#E8563A',
              color: 'white',
              border: 'none',
              borderRadius: '5px',
              cursor: 'pointer'
            }}
          >
            Reload Page
          </button>
        </div>
      );
    }

    return this.props.children;
  }
}

// Check if root element exists
const rootElement = document.getElementById("root");
if (!rootElement) {
  console.error("Root element not found!");
} else {
  try {
    const root = ReactDOM.createRoot(rootElement);
    root.render(
      <React.StrictMode>
        <ErrorBoundary>
          <App />
        </ErrorBoundary>
      </React.StrictMode>
    );
  } catch (error) {
    console.error("Failed to render app:", error);
    rootElement.innerHTML = `
      <div style="padding: 20px; background: #1a1a1a; color: white; min-height: 100vh; font-family: sans-serif;">
        <h1 style="color: #E8563A;">Failed to Start Application</h1>
        <p>An error occurred during initialization:</p>
        <pre style="background: #333; padding: 10px; border-radius: 5px; overflow: auto; font-size: 12px;">${error?.toString()}</pre>
        <button onclick="window.location.reload()" style="margin-top: 10px; padding: 10px 20px; background: #E8563A; color: white; border: none; border-radius: 5px; cursor: pointer;">Reload Page</button>
      </div>
    `;
  }
}
