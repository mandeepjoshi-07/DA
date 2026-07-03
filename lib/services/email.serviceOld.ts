import nodemailer from 'nodemailer';

export interface EmailConfig {
  host: string;
  port: number;
  secure: boolean; // true for 465, false for other ports
  auth: {
    user: string;
    pass: string;
  };
}

export interface EmailOptions {
  to: string;
  subject: string;
  html: string;
  text?: string;
  isHtml?: boolean;
}

export class EmailService {
  private transporter: nodemailer.Transporter;
  private config: EmailConfig;

  constructor(config: EmailConfig) {
    this.transporter = nodemailer.createTransport(config);
    this.config = config;
  }

  /**
   * Send an email
   */
  async sendEmail(options: EmailOptions): Promise<boolean> {
    try {
      const mailOptions = {
        from: this.config.auth.user,
        to: options.to,
        subject: options.subject,
        html: options.html,
        text: options.isHtml ? options.html : options.text || this.htmlToText(options.html),
      };

      const info = await this.transporter.sendMail(mailOptions);
      console.log('Email sent successfully:', info.messageId);
      return true;
    } catch (error) {
      console.error('Error sending email:', error);
      return false;
    }
  }

  /**
   * Send password reset OTP email
   */
  async sendPasswordResetOTP(email: string, otp: string, firstName?: string): Promise<boolean> {
    const subject = 'Password Reset OTP - Duct Architect';
    const html = this.generatePasswordResetHTML(otp, firstName);

    return this.sendEmail({
      to: email,
      subject,
      html,
    });
  }

  /**
   * Send welcome email
   */
  async sendWelcomeEmail(email: string, firstName?: string): Promise<boolean> {
    const subject = 'Welcome to Duct Architect!';
    const html = this.generateWelcomeHTML(firstName);

    return this.sendEmail({
      to: email,
      subject,
      html,
    });
  }

  /**
   * Send email verification email
   */
  async sendVerificationEmail(email: string, firstName: string, lastName: string, verificationUrl: string): Promise<boolean> {
    const subject = 'Verify Your Email - Duct Architect';
    const html = this.generateVerificationEmailHTML(firstName, lastName, verificationUrl);

    return this.sendEmail({
      to: email,
      subject,
      html,
      isHtml: true,
    });
  }

  /**
   * Generate password reset email HTML
   */
  private generatePasswordResetHTML(otp: string, firstName?: string): string {
    const greeting = firstName ? `Hi ${firstName},` : 'Hi,';

    return `
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="utf-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
        <title>Reset Your Duct Architect Password</title>
        <style>
          body { 
            font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; 
            line-height: 1.6; 
            color: #333; 
            margin: 0; 
            padding: 0; 
            background-color: #f5f5f5;
          }
          .email-container { 
            max-width: 600px; 
            margin: 0 auto; 
            background-color: #f5f5f5;
          }
          .header { 
            background: white; 
            padding: 20px; 
            display: flex; 
            justify-content: space-between; 
            align-items: center;
          }
          .logo { 
            display: flex; 
            align-items: center; 
            gap: 8px;
          }
          .logo-d { 
            width: 40px; 
            height: 40px; 
            background: #1e40af; 
            border-radius: 8px; 
            display: flex; 
            align-items: center; 
            justify-content: center; 
            color: white; 
            font-weight: bold; 
            font-size: 20px;
          }
          .logo-text { 
            display: flex; 
            flex-direction: column;
          }
          .logo-duct { 
            color: #1e40af; 
            font-weight: bold; 
            font-size: 18px; 
            margin: 0;
          }
          .logo-architect { 
            color: #6b7280; 
            font-size: 14px; 
            margin: 0;
          }
          .header-tagline { 
            color: #6b7280; 
            font-size: 12px; 
            text-align: right; 
            max-width: 200px;
          }
          .hero-banner { 
            background: linear-gradient(90deg, #1e40af 0%, #1e40af 50%, transparent 50%), 
                        url('${process.env.NEXT_PUBLIC_APP_URL || 'https://ductarchitect.com'}/forgetPass1.png') right center/cover no-repeat;
            height: 200px; 
            display: flex; 
            align-items: center; 
            justify-content: center; 
            position: relative;
          }
          .hero-banner::before {
            content: '';
            position: absolute;
            left: 0;
            top: 0;
            width: 50%;
            height: 100%;
            background: #1e40af;
            opacity: 0.9;
          }
          .hero-text { 
            color: white; 
            font-size: 28px; 
            font-weight: bold; 
            text-align: center; 
            z-index: 1;
            position: relative;
            text-shadow: 2px 2px 4px rgba(0,0,0,0.3);
          }
          .content-card { 
            background: white; 
            margin: 20px; 
            padding: 40px; 
            border-radius: 8px; 
            box-shadow: 0 2px 10px rgba(0,0,0,0.1);
          }
          .greeting { 
            font-size: 16px; 
            margin-bottom: 20px; 
            color: #333;
          }
          .main-text { 
            font-size: 16px; 
            margin-bottom: 20px; 
            color: #333;
          }
          .otp-section { 
            margin: 30px 0; 
            text-align: center;
          }
          .otp-label { 
            font-size: 16px; 
            margin-bottom: 15px; 
            color: #333;
          }
          .otp-box { 
            background: #f8fafc; 
            border: 2px solid #1e40af; 
            border-radius: 8px; 
            padding: 20px; 
            display: inline-block; 
            margin: 10px 0;
          }
          .otp-code { 
            font-size: 32px; 
            font-weight: bold; 
            color: #1e40af; 
            letter-spacing: 6px; 
            font-family: 'Courier New', monospace;
          }
          .security-note { 
            background: #fef3c7; 
            border-left: 4px solid #f59e0b; 
            padding: 15px; 
            margin: 20px 0; 
            border-radius: 4px;
          }
          .security-note strong { 
            color: #92400e;
          }
          .expiry-text { 
            font-size: 14px; 
            color: #6b7280; 
            margin: 15px 0;
          }
          .team-signature { 
            margin-top: 30px; 
            font-size: 16px; 
            color: #333;
          }
          .website-link { 
            color: #1e40af; 
            text-decoration: none; 
            font-weight: 500;
          }
          .slogan { 
            font-style: italic; 
            color: #6b7280; 
            font-size: 14px; 
            margin-top: 10px;
          }
          .footer { 
            background: #1e40af; 
            color: white; 
            padding: 40px 20px 20px; 
            margin-top: 20px;
          }
          .footer-content { 
            display: flex; 
            justify-content: space-between; 
            margin-bottom: 30px;
          }
          .footer-section { 
            flex: 1; 
            margin: 0 15px;
          }
          .footer-logo { 
            margin-bottom: 15px;
          }
          .footer-logo .logo-d { 
            background: white; 
            color: #1e40af;
          }
          .footer-logo .logo-duct { 
            color: white;
          }
          .footer-logo .logo-architect { 
            color: #cbd5e1;
          }
          .footer-description { 
            font-size: 14px; 
            color: #cbd5e1; 
            line-height: 1.5;
          }
          .footer-section h3 { 
            color: white; 
            font-size: 16px; 
            margin-bottom: 15px; 
            font-weight: bold;
          }
          .contact-item { 
            display: flex; 
            align-items: center; 
            margin-bottom: 10px; 
            color: white;
          }
          .contact-item .icon { 
            width: 16px; 
            height: 16px; 
            margin-right: 10px; 
            opacity: 0.8;
          }
          .contact-item .text { 
            font-size: 14px;
          }
          .contact-item .subtext { 
            font-size: 12px; 
            color: #cbd5e1; 
            margin-top: 2px;
          }
          .footer-links { 
            list-style: none; 
            padding: 0; 
            margin: 0;
          }
          .footer-links li { 
            margin-bottom: 8px;
          }
          .footer-links a { 
            color: white; 
            text-decoration: none; 
            font-size: 14px;
          }
          .footer-links a:hover { 
            text-decoration: underline;
          }
          .footer-bottom { 
            border-top: 1px solid #3b82f6; 
            padding-top: 20px; 
            display: flex; 
            justify-content: space-between; 
            align-items: center;
          }
          .copyright { 
            font-size: 12px; 
            color: #cbd5e1;
          }
          .social-icons { 
            display: flex; 
            gap: 10px;
          }
          .social-icon { 
            width: 24px; 
            height: 24px; 
            background: white; 
            border-radius: 50%; 
            display: flex; 
            align-items: center; 
            justify-content: center; 
            color: #1e40af; 
            font-size: 12px;
          }
          @media (max-width: 600px) {
            .header { flex-direction: column; text-align: center; gap: 15px; }
            .hero-text { font-size: 24px; }
            .footer-content { flex-direction: column; }
            .footer-section { margin: 15px 0; }
            .footer-bottom { flex-direction: column; gap: 15px; text-align: center; }
          }
        </style>
      </head>
      <body>
        <div class="email-container">
          <!-- Header -->
          <div class="header">
            <div class="logo">
              <div class="logo-d">D</div>
              <div class="logo-text">
                <div class="logo-duct">DUCT</div>
                <div class="logo-architect">Architect</div>
              </div>
            </div>
            <div class="header-tagline">
              All-in-One HVAC Project Management Software for Modern Contractors
            </div>
          </div>

          <!-- Hero Banner -->
          <div class="hero-banner">
            <div class="hero-text">
              RESET YOUR DUCT<br>ARCHITECT PASSWORD
            </div>
          </div>

          <!-- Main Content -->
          <div class="content-card">
            <div class="greeting">${greeting}</div>
            <div class="main-text">
              We received a request to reset your password for your Duct Architect account.
            </div>
            <div class="main-text">
              If this was you, use the OTP below to set a new password:
            </div>
            
            <div class="otp-section">
              <div class="otp-label">🔒 Your Password Reset Code</div>
              <div class="otp-box">
                <div class="otp-code">${otp}</div>
              </div>
            </div>
            
            <div class="expiry-text">
              This code will expire in 10 minutes for your security.
            </div>
            
            <div class="security-note">
              <strong>Security Notice:</strong> If you didn't request this change, please ignore this email - your account remains secure.
            </div>
            
            <div class="team-signature">
              The Duct Architect Team<br>
              <a href="https://www.ductarchitect.com" class="website-link">www.ductarchitect.com</a><br>
              <div class="slogan">Smarter tools. Faster work. Better results.</div>
            </div>
          </div>

          <!-- Footer -->
          <div class="footer">
            <div class="footer-content">
              <div class="footer-section">
                <div class="footer-logo">
                  <div class="logo">
                    <div class="logo-d">D</div>
                    <div class="logo-text">
                      <div class="logo-duct">DUCT</div>
                      <div class="logo-architect">Architect</div>
                    </div>
                  </div>
                </div>
                <div class="footer-description">
                  Trusted by over 5,000+ HVAC contractors worldwide. We're revolutionizing how professionals design, calculate, and manage HVAC projects.
                </div>
              </div>
              
              <div class="footer-section">
                <h3>Get in Touch</h3>
                <div class="contact-item">
                  <div class="icon">📧</div>
                  <div>
                    <div class="text">support@ductarchitect.com</div>
                    <div class="subtext">We respond within 2 hours</div>
                  </div>
                </div>
                <div class="contact-item">
                  <div class="icon">📞</div>
                  <div>
                    <div class="text">+91 9251643282</div>
                    <div class="subtext">Mon-Fri 8AM-6PM EST</div>
                  </div>
                </div>
              </div>
              
              <div class="footer-section">
                <h3>Quick Links</h3>
                <ul class="footer-links">
                  <li><a href="#">Let's Get You In</a></li>
                  <li><a href="#">Terms & Conditions</a></li>
                  <li><a href="#">Privacy Policy</a></li>
                </ul>
              </div>
            </div>
            
            <div class="footer-bottom">
              <div class="copyright">
                © ${new Date().getFullYear()} Duct Architect • Empowering HVAC Excellence
              </div>
              <div class="social-icons">
                <div class="social-icon">📷</div>
                <div class="social-icon">💼</div>
                <div class="social-icon">👥</div>
                <div class="social-icon">📺</div>
              </div>
            </div>
          </div>
        </div>
      </body>
      </html>
    `;
  }

  /**
   * Generate welcome email HTML
   */
  private generateWelcomeHTML(firstName?: string): string {
    const greeting = firstName ? `Welcome ${firstName}!` : 'Welcome!';

    return `
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="utf-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
        <title>Welcome to Duct Architect</title>
        <style>
          body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; }
          .container { max-width: 600px; margin: 0 auto; padding: 20px; }
          .header { background: #2563eb; color: white; padding: 20px; text-align: center; border-radius: 8px 8px 0 0; }
          .content { background: #f8fafc; padding: 30px; border-radius: 0 0 8px 8px; }
          .cta-button { display: inline-block; background: #2563eb; color: white; padding: 12px 24px; text-decoration: none; border-radius: 6px; margin: 20px 0; }
          .footer { text-align: center; margin-top: 30px; color: #64748b; font-size: 14px; }
        </style>
      </head>
      <body>
        <div class="container">
          <div class="header">
            <h1>Duct Architect</h1>
            <p>Welcome to the Team!</p>
          </div>
          <div class="content">
            <h2>${greeting}</h2>
            <p>We're excited to have you on board! Duct Architect is your comprehensive solution for HVAC duct design, calculations, and project management.</p>
            
            <h3>What you can do with Duct Architect:</h3>
            <ul>
              <li>Create and manage HVAC duct projects</li>
              <li>Perform accurate duct calculations</li>
              <li>Generate detailed reports and documentation</li>
              <li>Manage inventory and suppliers</li>
              <li>Track maintenance schedules</li>
              <li>Collaborate with your team</li>
            </ul>
            
            <p>Ready to get started?</p>
            <a href="#" class="cta-button">Access Your Dashboard</a>
            
            <p>If you have any questions or need help getting started, our support team is here to help!</p>
            
            <p>Best regards,<br>The Duct Architect Team</p>
          </div>
          <div class="footer">
            <p>&copy; ${new Date().getFullYear()} Duct Architect. All rights reserved.</p>
          </div>
        </div>
      </body>
      </html>
    `;
  }

  /**
   * Generate email verification HTML
   */
  private generateVerificationEmailHTML(firstName: string, lastName: string, verificationUrl: string): string {
    return `
    <!DOCTYPE html>
    <html lang="en">
    <head>
      <meta charset="utf-8">
      <meta name="viewport" content="width=device-width, initial-scale=1.0">
      <title>Verify Your Email - Duct Architect</title>
      <style>
        body {
          font-family: 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif;
          background-color: #f9fafb;
          color: #111827;
          margin: 0;
          padding: 24px;
        }
        .container {
          max-width: 600px;
          margin: 0 auto;
          background: #ffffff;
          border-radius: 1rem;
          overflow: hidden;
          box-shadow: 0 10px 15px -3px rgba(0,0,0,0.1), 0 4px 6px -4px rgba(0,0,0,0.1);
        }
        .header {
          background: linear-gradient(135deg, #2563eb, #1d4ed8);
          padding: 48px 32px;
          text-align: center;
          color: #fff;
        }
        .logo {
          font-size: 28px;
          font-weight: 700;
          margin-bottom: 8px;
        }
        .subtitle {
          font-size: 16px;
          opacity: 0.9;
        }
        .content {
          padding: 40px 32px;
        }
        .greeting {
          font-size: 22px;
          font-weight: 600;
          margin-bottom: 20px;
        }
        .text {
          font-size: 16px;
          color: #4b5563;
          line-height: 1.7;
          margin-bottom: 30px;
        }
        .btn-container {
          text-align: center;
          margin: 40px 0;
        }
        .btn {
          display: inline-block;
          background: linear-gradient(135deg, #2563eb, #1d4ed8);
          color: #ffffff;
          font-weight: 600;
          text-decoration: none;
          padding: 14px 36px;
          border-radius: 8px;
          font-size: 16px;
          box-shadow: 0 4px 14px rgba(37, 99, 235, 0.3);
          transition: all 0.2s ease-in-out;
        }
        .btn:hover {
          box-shadow: 0 6px 20px rgba(37, 99, 235, 0.4);
          transform: translateY(-1px);
        }
        .link-box {
          background-color: #f3f4f6;
          padding: 16px;
          border-left: 4px solid #2563eb;
          border-radius: 8px;
          margin: 30px 0;
        }
        .link-label {
          font-size: 14px;
          color: #6b7280;
          margin-bottom: 8px;
        }
        .link {
          font-family: monospace;
          font-size: 13px;
          color: #374151;
          word-break: break-all;
          background: #fff;
          border: 1px solid #d1d5db;
          border-radius: 6px;
          padding: 10px;
        }
        .warning {
          background: #fef3c7;
          border: 1px solid #fcd34d;
          border-radius: 8px;
          padding: 20px;
          color: #92400e;
          margin-top: 24px;
        }
        .footer {
          text-align: center;
          padding: 32px;
          background: #f9fafb;
          border-top: 1px solid #e5e7eb;
        }
        .footer-text {
          color: #6b7280;
          font-size: 14px;
          margin-bottom: 6px;
        }
        .footer-copy {
          color: #9ca3af;
          font-size: 12px;
        }
        @media (max-width: 640px) {
          .content, .header, .footer { padding: 24px; }
          .btn { font-size: 15px; padding: 12px 28px; }
        }
      </style>
    </head>
    <body>
      <div class="container">
        <div class="header">
          <div class="logo">Duct Architect</div>
          <div class="subtitle">Email Verification Required</div>
        </div>
  
        <div class="content">
          <div class="greeting">Hello ${firstName} ${lastName}! 👋</div>
          <div class="text">
            Welcome to <strong>Duct Architect</strong>! To complete your account setup, please verify your email address by clicking the button below.
          </div>
  
          <div class="btn-container">
            <a href="${verificationUrl}" class="btn">Verify My Email</a>
          </div>
  
          <div class="link-box">
            <div class="link-label">If the button doesn’t work, copy and paste this link into your browser:</div>
            <div class="link">${verificationUrl}</div>
          </div>
  
          <div class="warning">
            ⚠️ This verification link will expire in <strong>24 hours</strong>. If you didn’t create an account with Duct Architect, please ignore this email.
          </div>
  
          <div style="text-align:center; margin-top:40px;">
            <p style="color:#374151; font-size:16px;">Best regards,<br><strong>The Duct Architect Team</strong></p>
            <p style="color:#6b7280; font-size:14px;">Need help? Contact our support team anytime.</p>
          </div>
        </div>
  
        <div class="footer">
          <div class="footer-text">This email was sent by Duct Architect. If you have any questions, please contact our support team.</div>
          <div class="footer-copy">&copy; ${new Date().getFullYear()} Duct Architect. All rights reserved.</div>
        </div>
      </div>
    </body>
    </html>
    `;
  }


  /**
   * Convert HTML to plain text
   */
  private htmlToText(html: string): string {
    return html
      .replace(/<[^>]*>/g, '')
      .replace(/&nbsp;/g, ' ')
      .replace(/&amp;/g, '&')
      .replace(/&lt;/g, '<')
      .replace(/&gt;/g, '>')
      .replace(/&quot;/g, '"')
      .trim();
  }

  /**
   * Verify email configuration by testing the connection
   */
  async verifyConnection(): Promise<boolean> {
    try {
      await this.transporter.verify();
      console.log('Email service connection verified successfully');
      return true;
    } catch (error) {
      console.error('Email service connection failed:', error);
      return false;
    }
  }
}

/**
 * Create email service instance with environment variables
 */
export function createEmailService(): EmailService | null {
  const config: EmailConfig = {
    host: process.env.SMTP_HOST || 'smtp.gmail.com',
    port: parseInt(process.env.SMTP_PORT || '587'),
    secure: process.env.SMTP_SECURE === 'true',
    auth: {
      user: process.env.SMTP_USER || '',
      pass: process.env.SMTP_PASS || '',
    },
  };

  console.log('config', config);

  // Check if required configuration is present
  if (!config.auth.user || !config.auth.pass) {
    console.warn('Email service not configured: Missing SMTP credentials');
    return null;
  }

  return new EmailService(config);
}

/**
 * Default email service instance
 */
export const emailService = createEmailService();