import { useEffect, useRef } from "react";

const EmberBackground = () => {
  const canvasRef = useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext("2d");
    let animationId;
    let particles = [];

    const resize = () => {
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;
    };

    resize();
    window.addEventListener("resize", resize);

    // Ember colors
    const colors = [
      { r: 232, g: 93, b: 4, a: 0.8 },    // Deep orange #E85D04
      { r: 220, g: 118, b: 51, a: 0.7 },  // Burnt amber #DC7633
      { r: 192, g: 57, b: 43, a: 0.6 },   // Soft red #C0392B
      { r: 244, g: 208, b: 63, a: 0.9 }   // Bright gold #F4D03F (sparks)
    ];

    class Particle {
      constructor(isSpark = false) {
        this.reset(isSpark);
      }

      reset(isSpark = false) {
        this.x = Math.random() * canvas.width;
        this.y = canvas.height + 10;
        this.isSpark = isSpark;
        
        // Size: sparks are smaller, embers are 2-4px
        this.size = isSpark ? Math.random() * 2 + 1 : Math.random() * 2 + 2;
        
        // Speed: sparks move faster
        this.speedY = isSpark ? Math.random() * 0.8 + 0.6 : Math.random() * 0.4 + 0.2;
        
        // Horizontal sway
        this.speedX = (Math.random() - 0.5) * 0.3;
        this.swayAmplitude = Math.random() * 20 + 10;
        this.swayOffset = Math.random() * Math.PI * 2;
        
        // Color
        if (isSpark) {
          this.color = colors[3]; // Gold for sparks
        } else {
          this.color = colors[Math.floor(Math.random() * 3)];
        }
        
        // Lifecycle
        this.life = 0;
        this.maxLife = isSpark ? 400 : 800; // Sparks live shorter
        this.fadeStart = this.maxLife * 0.6;
      }

      update() {
        this.life++;
        
        // Move upward with sway
        this.y -= this.speedY;
        this.x += Math.sin(this.life * 0.02 + this.swayOffset) * 0.3 + this.speedX;
        
        // Reset if off screen or life ended
        if (this.y < -10 || this.life > this.maxLife) {
          this.reset(Math.random() < 0.05); // 5% chance to be a spark
        }
      }

      draw() {
        // Calculate opacity based on position and life
        let opacity = this.color.a;
        
        // Fade in at bottom
        const bottomFade = Math.min(1, (canvas.height - this.y) / 100);
        
        // Fade out at top
        const topFade = Math.min(1, this.y / (canvas.height * 0.3));
        
        // Life fade
        let lifeFade = 1;
        if (this.life > this.fadeStart) {
          lifeFade = 1 - (this.life - this.fadeStart) / (this.maxLife - this.fadeStart);
        }
        
        // Brightest in middle third
        const middleBrightness = this.y > canvas.height * 0.33 && this.y < canvas.height * 0.66 ? 1.2 : 1;
        
        opacity *= bottomFade * topFade * lifeFade * middleBrightness;
        
        if (opacity <= 0) return;
        
        ctx.beginPath();
        ctx.arc(this.x, this.y, this.size, 0, Math.PI * 2);
        
        // Add glow effect
        const gradient = ctx.createRadialGradient(
          this.x, this.y, 0,
          this.x, this.y, this.size * 2
        );
        gradient.addColorStop(0, `rgba(${this.color.r}, ${this.color.g}, ${this.color.b}, ${opacity})`);
        gradient.addColorStop(0.5, `rgba(${this.color.r}, ${this.color.g}, ${this.color.b}, ${opacity * 0.5})`);
        gradient.addColorStop(1, `rgba(${this.color.r}, ${this.color.g}, ${this.color.b}, 0)`);
        
        ctx.fillStyle = gradient;
        ctx.fill();
      }
    }

    // Initialize particles (30-50)
    const particleCount = 40;
    for (let i = 0; i < particleCount; i++) {
      const particle = new Particle(i < 2); // First 2 are sparks
      // Spread them out initially
      particle.y = Math.random() * canvas.height;
      particle.life = Math.random() * 400;
      particles.push(particle);
    }

    const animate = () => {
      // Clear with slight trail effect
      ctx.fillStyle = "rgba(0, 0, 0, 0.1)";
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      
      // Draw bottom glow
      const glowGradient = ctx.createLinearGradient(0, canvas.height, 0, canvas.height - 150);
      glowGradient.addColorStop(0, "rgba(232, 93, 4, 0.08)");
      glowGradient.addColorStop(0.5, "rgba(232, 93, 4, 0.03)");
      glowGradient.addColorStop(1, "rgba(232, 93, 4, 0)");
      ctx.fillStyle = glowGradient;
      ctx.fillRect(0, canvas.height - 150, canvas.width, 150);
      
      // Update and draw particles
      particles.forEach(particle => {
        particle.update();
        particle.draw();
      });
      
      animationId = requestAnimationFrame(animate);
    };

    animate();

    return () => {
      window.removeEventListener("resize", resize);
      cancelAnimationFrame(animationId);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      className="fixed inset-0 pointer-events-none"
      style={{ background: "#000000" }}
    />
  );
};

export default EmberBackground;
