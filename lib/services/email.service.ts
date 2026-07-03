import nodemailer from 'nodemailer'

/**
 * CC support@ only when app is running on ductarchitect.com (not on ductmaster.microlent.com).
 */
function shouldCcSupport(): boolean {
  const url = (process.env.NEXT_PUBLIC_BASE_URL || process.env.NEXT_PUBLIC_API_URL || "").toLowerCase()
  return url.includes("ductarchitect.com")
}

export interface EmailConfig {
  host: string
  port: number
  secure: boolean // true for 465, false for other ports
  auth: {
    user: string
    pass: string
  }
}

export interface EmailOptions {
  to: string
  subject: string
  html: string
  text?: string
  isHtml?: boolean
}

export class EmailService {
  private transporter: nodemailer.Transporter
  private config: EmailConfig

  constructor(config: EmailConfig) {
    this.transporter = nodemailer.createTransport(config)
    this.config = config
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
        ...(shouldCcSupport() && process.env.ADMIN_EMAIL ? { cc: process.env.ADMIN_EMAIL } : {}),
        text: options.isHtml
          ? options.html
          : options.text || this.htmlToText(options.html)

      }

      const info = await this.transporter.sendMail(mailOptions)
      console.log('Email sent successfully:', info.messageId)
      return true
    } catch (error) {
      console.error('Error sending email:', error)
      return false
    }
  }

  /**
   * Send password reset OTP email
   */
  async sendPasswordResetOTP(
    email: string,
    otp: string,
    firstName?: string
  ): Promise<boolean> {
    const subject = 'Password Reset OTP - Duct Architect'
    const html = this.generatePasswordResetHTML(otp, firstName)

    return this.sendEmail({
      to: email,
      subject,
      html
    })
  }

  /**
   * Send HVAC template download email with secure token link
   */
  async sendHvacTemplateDownloadEmail(
    email: string,
    firstName: string,
    downloadUrl: string
  ): Promise<boolean> {
    const subject = 'Your HVAC Load Calculator Template — Duct Architect'
    const html = this.generateHvacTemplateDownloadHTML(firstName, downloadUrl)
    return this.sendEmail({ to: email, subject, html })
  }

  /**
   * Generate HVAC template download email HTML
   */
  private generateHvacTemplateDownloadHTML(firstName: string, downloadUrl: string): string {
    const greeting = firstName ? `Hi ${firstName},` : 'Hi there,'
    const baseUrl = process.env.NEXT_PUBLIC_APP_URL || 'https://ductarchitect.com'
    return `
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="utf-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
        <title>Your HVAC Load Calculator Template</title>
        <style>
          body { font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; line-height: 1.6; color: #333; margin: 0; padding: 0; background-color: #f5f5f5; }
          .email-container { max-width: 600px; margin: 0 auto; background-color: #ffffff; }
          .header { background: #fff; padding: 20px 30px; display: flex; align-items: center; justify-content: space-between; border-bottom: 1px solid #e5e7eb; }
          .logo-image { width: 80px; height: auto; object-fit: contain; }
          .call-us { color: #1e40af; font-size: 13px; font-weight: bold; text-align: right; }
          .hero-banner { background: linear-gradient(135deg, #1e3a8a 0%, #1e40af 50%, #3b82f6 100%); padding: 40px 30px; text-align: center; }
          .hero-graphic { width: 120px; height: 120px; margin: 0 auto 20px; background: rgba(255,255,255,0.1); border-radius: 16px; display: flex; align-items: center; justify-content: center; }
          .hero-title { color: #ffffff; font-size: 22px; font-weight: bold; margin: 0; }
          .hero-subtitle { color: #bfdbfe; font-size: 14px; margin-top: 8px; }
          .content-card { background: #fff; margin: 0; padding: 36px 30px; }
          .greeting { font-size: 16px; color: #333; margin-bottom: 16px; }
          .main-text { font-size: 15px; color: #555; line-height: 1.7; margin-bottom: 20px; }
          .download-btn { display: block; width: fit-content; margin: 28px auto; padding: 14px 36px; background: #1e40af; color: #ffffff !important; text-decoration: none; border-radius: 8px; font-size: 16px; font-weight: bold; text-align: center; letter-spacing: 0.5px; }
          .divider { border: none; border-top: 1px solid #e5e7eb; margin: 24px 0; }
          .note { font-size: 13px; color: #9ca3af; text-align: center; margin-top: 8px; }
          .cta-box { background: #eff6ff; border: 1px solid #bfdbfe; border-radius: 8px; padding: 20px 24px; margin-top: 28px; }
          .cta-box-title { font-size: 15px; font-weight: bold; color: #1e3a8a; margin-bottom: 8px; }
          .cta-box-text { font-size: 13px; color: #4b5563; margin-bottom: 14px; }
          .cta-link { display: inline-block; padding: 10px 24px; background: #fff; border: 1.5px solid #1e40af; color: #1e40af; border-radius: 6px; font-size: 13px; font-weight: bold; text-decoration: none; }
          .signature { margin-top: 28px; font-size: 14px; color: #555; }
          .footer { background: #003393; padding: 28px 30px; }
          .footer-logo { color: #fff; font-size: 16px; font-weight: bold; margin-bottom: 6px; }
          .footer-desc { color: #93c5fd; font-size: 12px; margin-bottom: 16px; }
          .footer-contact { color: #bfdbfe; font-size: 12px; margin-bottom: 4px; }
          .footer-bottom { margin-top: 16px; padding-top: 14px; border-top: 1px solid rgba(255,255,255,0.15); color: #93c5fd; font-size: 11px; text-align: center; }
          .social-row { display: flex; gap: 10px; margin-top: 12px; }
          .social-icon { width: 28px; height: 28px; background: rgba(255,255,255,0.15); border-radius: 50%; display: flex; align-items: center; justify-content: center; }
        </style>
      </head>
      <body>
        <div class="email-container">
          <div class="header">
            <img src="${baseUrl}/logo.png" alt="Duct Architect" class="logo-image" />
            <div class="call-us">CALL US:<br/>+91 9251643282</div>
          </div>

          <div class="hero-banner">
            <div style="text-align:center;">
              <div style="font-size:48px; margin-bottom:12px;">📊</div>
              <div class="hero-title">HVAC Calculator Collection</div>
              <div class="hero-subtitle">Your free template is ready to download</div>
            </div>
          </div>

          <div class="content-card">
            <p class="greeting">${greeting}</p>
            <p class="main-text">
              Thanks for downloading the <strong>HVAC Load Calculator Template</strong>. We put a lot of time,
              effort, and value into all of our resources, so we're sure you'll find it useful.
            </p>
            <p class="main-text">
              To make sure you have easy access from anywhere, we're sending it directly to your inbox.
              Click the button below to download your template:
            </p>

            <a href="${downloadUrl}" class="download-btn">DOWNLOAD NOW</a>

            <hr class="divider" />

            <div class="cta-box">
              <div class="cta-box-title">Go beyond spreadsheets with Duct Architect</div>
              <div class="cta-box-text">
                Calculators are only the tip of the iceberg. Duct Architect automates HVAC load calculations,
                duct system design, and project management — all in one platform.
                <br/><br/>
                Want to explore what we do? <strong>Start a free 14-day trial</strong> today.
              </div>
              <a href="${baseUrl}/auth/register" class="cta-link">Start Free 14-Day Trial →</a>
            </div>

            <div class="signature">
              Best regards,<br/>
              <strong>The Duct Architect Team</strong><br/>
              <a href="${baseUrl}" style="color:#1e40af; text-decoration:none;">www.ductarchitect.com</a>
            </div>

            <p class="note">This download link is unique to you and expires in 7 days.</p>
          </div>

          <div class="footer">
            <div class="footer-logo">Duct Architect</div>
            <div class="footer-desc">Trusted by HVAC contractors worldwide. Smarter tools. Faster work. Better results.</div>
            <div class="footer-contact">📧 support@ductarchitect.com &nbsp;|&nbsp; 📞 +91 9251643282</div>
            <div class="footer-bottom">© ${new Date().getFullYear()} Duct Architect. All rights reserved.</div>
          </div>
        </div>
      </body>
      </html>
    `
  }

  /**
   * Send lead capture OTP email
   */
  async sendLeadCaptureOTP(
    email: string,
    otp: string,
    firstName: string
  ): Promise<boolean> {
    const subject = 'Your Free Calculator Access Code - Duct Architect'
    const html = this.generateLeadCaptureHTML(otp, firstName)

    return this.sendEmail({
      to: email,
      subject,
      html
    })
  }

  /**
   * Send welcome email
   */
  async sendWelcomeEmail(email: string, firstName?: string): Promise<boolean> {
    const subject = 'Welcome to Duct Architect!'
    const html = this.generateWelcomeHTML(firstName)

    return this.sendEmail({
      to: email,
      subject,
      html
    })
  }

  /**
   * Send email verification email
   */
  async sendVerificationEmail(
    email: string,
    firstName: string,
    lastName: string,
    verificationUrl: string
  ): Promise<boolean> {
    const subject = 'Verify Your Email - Duct Architect'
    const html = this.generateVerificationEmailHTML(
      firstName,
      lastName,
      verificationUrl
    )

    return this.sendEmail({
      to: email,
      subject,
      html,
      isHtml: true
    })
  }

  /**
   * Generate password reset email HTML
   */
  private generatePasswordResetHTML(otp: string, firstName?: string): string {
    const greeting = firstName ? `Hello ${firstName},` : 'Hello,'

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
            background-color: #fff;
          }
          .email-container { 
            max-width: 800px; 
            margin: 0 auto; 
            background-color: #fff;
          }
          .header { 
            background: #fff; 
            padding: 20px; 
            display: flex;
                     }
          .logo { 
           width: 50%;
          }
          .logo-image { 
               width: 80px;
    height: 60px;
            object-fit: contain;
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
          color: #000;
    font-size: 14px;
    text-align: start;
    max-width: 300px;
          }
          .hero-banner { 
            background: url('${process.env.NEXT_PUBLIC_APP_URL || 'https://ductarchitect.com'
      }/forgetPass3.png') right center/cover no-repeat;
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
            font-size: 40px; 
            font-weight: bold; 
            z-index: 1;
            position: relative;
            text-shadow: 2px 2px 4px rgba(0,0,0,0.3);
            margin: auto;
          }
          .content-card { 
            background: white; 
            margin: 20px; 
            padding: 40px; 
            border-radius: 8px; 
            box-shadow: 0 2px 10px rgba(0,0,0,0.1);
            border: 1px solid #D9D9D9;
          }
          .greeting { 
            font-size: 16px; 
            color: #333;
          }
          .main-text { 
            font-size: 16px; 
            color: #333;
          }
          .otp-section { 
            margin: 15px 0; 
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
            padding: 2px 20px; 
            display: inline-block; 
          }
          .otp-code { 
            font-size: 32px; 
            font-weight: bold; 
            color: #1e40af; 
            letter-spacing: 6px; 
          }
          .security-note { 
            background: #fef3c7; 
            border-left: 4px solid #f59e0b; 
            padding: 15px; 
            margin: 10px 0; 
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
            background: #003393; 
            color: white; 
            margin-top: 20px;
          }
          .footer-content { 
            display: flex; 
            padding: 20px;
          }
          .footer-section { 
            flex: 1; 
            margin: 0 15px;
            width: 33%;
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
            color: #C6C6C6; 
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
            width: 25px; 
            height: 25px; 
            margin-right: 10px; 
                margin-top: 10px;
    background: #fff;
    border-radius: 5px;
          }
          .contact-item .icon img{ 
           width: 18px;
    height: 18px;
    margin-right: 10px;
    padding: 4px;
          }
          .contact-item .text { 
            font-size: 14px;
          }
          .contact-item .text a{ 
           color: #fff;
    text-decoration: none;
    font-size: 16px;
          }
          .contact-item .subtext { 
            font-size: 12px; 
            color: #A8A8A8; 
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
          background: #0081E9;
          padding: 10px 35px;
            display: flex; 
            justify-content: space-between; 
            align-items: center;
          }
          .copyright { 
            font-size: 12px; 
            color: #fff;
            width: 70%;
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
            .icon-logo{
            margin-right:10px;}
            .icon-logo img{
           width:20px;
           height:20px;
            }

          @media (max-width: 600px) {
            .header { flex-direction: column; text-align: center; gap: 15px; }
            .hero-text { font-size: 24px; }
            .footer-content { flex-direction: column; }
            .footer-section { margin: 15px 0; }
            .footer-bottom { flex-direction: column; gap: 15px; text-align: center; }
             .footer-section { 
            flex: 1; 
            margin: 0 15px;
            width: 100%;
          }
          }
        </style>
      </head>
      <body>
        <div class="email-container">
          <!-- Header -->
          <div class="header">
            <div class="logo">
              <img src="https://ductarchitect.com/logo.png" alt="Duct Architect" class="logo-image" /> 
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
                sss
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
                    <img src="https://ductarchitect.com/DuctArchiteclogo.png" alt="Duct Architect" class="logo-image" />
                  </div>
                </div>
                <div class="footer-description">
                  Trusted by over 5,000+ HVAC contractors worldwide. We're revolutionizing how professionals design, calculate, and manage HVAC projects.
                </div>
              </div>
              
              <div class="footer-section">
                <h3>Get in Touch</h3>
                <div class="contact-item">
                  <div class="icon"><img src="https://ductmaster.microlent.com//email.png" alt="email"  /></div>
                  <div>
                    <div class="text">support@ductarchitect.com</div>
                    <div class="subtext">We respond within 2 hours</div>
                  </div>
                </div>
                <div class="contact-item">
                  <div class="icon"><img src="https://ductmaster.microlent.com//call.png" alt="call"  /></div>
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
               <div class="icon-logo"> <img src="https://ductmaster.microlent.com//instagram.png" alt="instagram" class="logo-image" /></div>
               <div class="icon-logo"> <img src="https://ductmaster.microlent.com//linkedin.png" alt="linkedin" class="logo-image" /></div>
               <div class="icon-logo"> <img src="https://ductmaster.microlent.com//facebook.png" alt="facebook" class="logo-image" /></div>
               <div class="icon-logo"> <img src="https://ductmaster.microlent.com//youtube.png" alt="youtube" class="logo-image" /></div>
              </div>
            </div>
          </div>
        </div>
      </body>
      <html>
    `
  }

  /**
              </div>
            </div>
          </div>
        </div>
      </body>
      </html>
    `
  }

  /**
   * Generate welcome email HTML
   */
    private generateWelcomeHTML(firstName?: string): string {
    const appUrl = process.env.NEXT_PUBLIC_APP_URL || 'https://ductarchitect.com'
    const year = new Date().getFullYear()
    return `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Welcome to DuctArchitect</title>
  <style>
    body{margin:0;padding:0;font-family:'Segoe UI',Arial,sans-serif;background:#f1f5f9}
    .wrapper{max-width:600px;margin:40px auto;background:#fff;border-radius:12px;overflow:hidden;box-shadow:0 4px 24px rgba(0,0,0,.08)}
    .header{background:linear-gradient(135deg,#1e40af 0%,#2563eb 100%);padding:40px 32px;text-align:center}
    .header h1{margin:0;color:#fff;font-size:28px;font-weight:700}
    .header p{margin:8px 0 0;color:#bfdbfe;font-size:15px}
    .body{padding:40px 32px}
    .emoji{font-size:40px;display:block;text-align:center;margin-bottom:16px}
    .body h2{margin:0 0 16px;color:#1e293b;font-size:22px;font-weight:700;text-align:center}
    .body p{margin:0 0 16px;color:#475569;font-size:15px;line-height:1.7}
    .highlight{background:#eff6ff;border-left:4px solid #2563eb;border-radius:0 8px 8px 0;padding:16px 20px;margin:24px 0;color:#1e40af;font-size:15px;line-height:1.7}
    .cta{text-align:center;margin:32px 0 8px}
    .cta a{display:inline-block;background:#2563eb;color:#fff;text-decoration:none;padding:14px 32px;border-radius:8px;font-size:15px;font-weight:600}
    .footer{background:#f8fafc;padding:24px 32px;text-align:center;border-top:1px solid #e2e8f0}
    .footer p{margin:0;color:#94a3b8;font-size:13px}
  </style>
</head>
<body>
  <div class="wrapper">
    <div class="header">
      <h1>DuctArchitect</h1>
    </div>
    <div class="body">
      <h2>Welcome to DuctArchitect! &#127881;</h2>
      <p>We're excited to have you on board. At DuctArchitect, we aim to simplify and enhance your workflow with smart, efficient solutions tailored to your needs.</p>
      <div class="highlight">
        Get ready to explore powerful features, streamline your processes, and take your projects to the next level. If you need any assistance, our team is always here to help.
      </div>
      <p style="text-align:center;color:#1e293b;font-weight:600;font-size:16px;">Let's build something great together!</p>
      <div class="cta">
        <a href="${appUrl}/dashboard">Go to Dashboard</a>
      </div>
    </div>
    <div class="footer">
      <p>&copy; ${year} DuctArchitect. All rights reserved.</p>
    </div>
  </div>
</body>
</html>`
  }

  /**
   * Generate lead capture email HTML
   */
  private generateLeadCaptureHTML(otp: string, firstName: string): string {
    const greeting = firstName ? `Hello ${firstName},` : 'Hello,'

    return `
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="utf-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
    
        <title>Your Free Calculator Access Code</title>
        <style>
          body { 
            font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; 
            line-height: 1.6; 
            color: #333; 
            margin: 0; 
            padding: 0; 
            background-color: #fff;
          }
          .email-container { 
            max-width: 800px; 
            margin: 0 auto; 
            background-color: #fff;
          }
          .header { 
            background: #fff; 
            padding: 20px; 
            display: flex;
          }
          .logo { 
            width: 50%;
          }
          .logo-image { 
            width: 80px;
            height: 60px;
            object-fit: contain;
          }
          .header-tagline { 
            color: #000;
            font-size: 14px;
            text-align: start;
            max-width: 300px;
          }
          .hero-banner { 
            background: url('${process.env.NEXT_PUBLIC_APP_URL || 'https://ductarchitect.com'}/forgetPass3.png') right center/cover no-repeat;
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
            font-size: 40px; 
            font-weight: bold; 
            z-index: 1;
            position: relative;
            text-shadow: 2px 2px 4px rgba(0,0,0,0.3);
            margin: auto;
          }
          .content-card { 
            background: white; 
            margin: 20px; 
            padding: 40px; 
            border-radius: 8px; 
            box-shadow: 0 2px 10px rgba(0,0,0,0.1);
            border: 1px solid #D9D9D9;
          }
          .greeting { 
            font-size: 16px; 
            color: #333;
          }
          .main-text { 
            font-size: 16px; 
            color: #333;
          }
          .otp-section { 
            margin: 15px 0; 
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
            padding: 2px 20px; 
            display: inline-block; 
          }
          .otp-code { 
            font-size: 32px; 
            font-weight: bold; 
            color: #1e40af; 
            letter-spacing: 6px; 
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
            background: #003393; 
            color: white; 
            margin-top: 20px;
          }
          .footer-content { 
            display: flex; 
            padding: 20px;
          }
          .footer-section { 
            flex: 1; 
            margin: 0 15px;
            width: 33%;
          }
          .footer-logo { 
            margin-bottom: 15px;
          }
          .footer-logo .logo-image { 
            width: 150px;
          }
          .footer-description { 
            font-size: 14px; 
            color: #C6C6C6; 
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
            width: 25px; 
            height: 25px; 
            margin-right: 10px; 
            margin-top: 10px;
            background: #fff;
            border-radius: 5px;
          }
          .contact-item .icon img{ 
            width: 18px;
            height: 18px;
            margin-right: 10px;
            padding: 4px;
          }
          .contact-item .text { 
            font-size: 14px;
          }
          .contact-item .text a { 
            color: #fff;
            text-decoration: none;
            font-size: 16px;
          }
          .contact-item .subtext { 
            font-size: 12px; 
            color: #A8A8A8; 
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
            background: #0081E9;
            padding: 10px 35px;
            display: flex; 
            justify-content: space-between; 
            align-items: center;
          }
          .copyright { 
            font-size: 12px; 
            color: #fff;
            width: 70%;
          }
          .social-icons { 
            display: flex; 
            gap: 10px;
          }
          .icon-logo{
            margin-right:10px;
          }
          .icon-logo img{
            width:20px;
            height:20px;
          }
          @media (max-width: 600px) {
            .header { flex-direction: column; text-align: center; gap: 15px; }
            .hero-text { font-size: 24px; }
            .footer-content { flex-direction: column; }
            .footer-section { margin: 15px 0; width: 100%; }
            .footer-bottom { flex-direction: column; gap: 15px; text-align: center; }
          }
        </style>
      </head>
      <body>
        <div class="email-container">
          <div class="header">
            <div class="logo">
              <img src="https://ductarchitect.com/logo.png" alt="Duct Architect" class="logo-image" /> 
            </div>
            <div class="header-tagline">
              All-in-One HVAC Project Management Software for Modern Contractors
            </div>
          </div>

          <div class="hero-banner">
            <div class="hero-text">
              YOUR ACCESS<br>CODE
            </div>
          </div>

          <div class="content-card">
            <div class="greeting">${greeting}</div>
            <div class="main-text">
              Thank you for trying out our Free Calculator at Duct Architect.
            </div>
            <div class="main-text">
              Please use the verification code below to view your calculation results:
            </div>
            
            <div class="otp-section">
              <div class="otp-label">🔒 Your Access Code</div>
              <div class="otp-box">
                <div class="otp-code">${otp}</div>
              </div>
            </div>
            
            <div class="expiry-text">
              This code will expire in 10 minutes.
            </div>
            
            <div class="team-signature">
              The Duct Architect Team<br>
              <a href="https://www.ductarchitect.com" class="website-link">www.ductarchitect.com</a><br>
              <div class="slogan">Smarter tools. Faster work. Better results.</div>
            </div>
          </div>

          <div class="footer">
            <div class="footer-content">
              <div class="footer-section">
                <div class="footer-logo">
                  <div class="logo">
                    <img src="https://ductarchitect.com/DuctArchiteclogo.png" alt="Duct Architect" class="logo-image" />
                  </div>
                </div>
                <div class="footer-description">
                  Trusted by over 5,000+ HVAC contractors worldwide. We're revolutionizing how professionals design, calculate, and manage HVAC projects.
                </div>
              </div>
              
              <div class="footer-section">
                <h3>Get in Touch</h3>
                <div class="contact-item">
                  <div class="icon"><img src="https://ductmaster.microlent.com//email.png" alt="email"  /></div>
                  <div>
                    <div class="text">support@ductarchitect.com</div>
                    <div class="subtext">We respond within 2 hours</div>
                  </div>
                </div>
                <div class="contact-item">
                  <div class="icon"><img src="https://ductmaster.microlent.com//call.png" alt="call"  /></div>
                  <div>
                    <div class="text">+91 9251643282</div>
                    <div class="subtext">Mon-Fri 8AM-6PM EST</div>
                  </div>
                </div>
              </div>
            </div>
            
            <div class="footer-bottom">
              <div class="copyright">
                © ${new Date().getFullYear()} Duct Architect • Empowering HVAC Excellence
              </div>
              <div class="social-icons">
               <div class="icon-logo"><img src="https://ductmaster.microlent.com//instagram.png" alt="instagram"/></div>
               <div class="icon-logo"><img src="https://ductmaster.microlent.com//linkedin.png" alt="linkedin"/></div>
               <div class="icon-logo"><img src="https://ductmaster.microlent.com//facebook.png" alt="facebook"/></div>
               <div class="icon-logo"><img src="https://ductmaster.microlent.com//youtube.png" alt="youtube"/></div>
              </div>
            </div>
          </div>
        </div>
      </body>
      </html>
    `
  }

  /**
   * Generate email verification HTML
   */
  private generateVerificationEmailHTML(
    firstName: string,
    lastName: string,
    verificationUrl: string
  ): string {
    const fullName = `${firstName} ${lastName}`.trim()
    return `
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="utf-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
        <title>Verify Your Email - Duct Architect</title>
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
              max-width: 800px;
    margin: 0 auto;
    background-color: #fff;
          }
          .header { 
           background: #fff;
    padding: 20px;
    display: flex;
          }
          .logo { 
          width: 50%;
          }
          .logo-image { 
               width: 80px;
    height: 60px;
            object-fit: contain;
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
           color: #000;
    font-size: 14px;
    text-align: start;
    max-width: 300px;
          }
          .hero-banner { 
            background: url('${process.env.NEXT_PUBLIC_APP_URL || 'https://ductarchitect.com'
      }/verified.png') right center/cover no-repeat;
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
    font-size: 35px;
    font-weight: bold;
    margin: auto;
          }
          .content-card { 
               background: white;
    margin: 20px;
    padding: 40px;
    border-radius: 8px;
    border: 1px solid #d9d9d9
          }
          .greeting { 
              font-size: 16px;
    color: #333;
          }
          .main-text { 
              font-size: 16px;
    color: #333;
          }
          .verification-link-section { 
            margin: 10px 0; 
            text-align: center;
          }
          .verification-link { 
            display: inline-block; 
            background: #1e40af; 
            color: white; 
            text-decoration: none; 
            padding: 14px 28px; 
            border-radius: 8px; 
            font-weight: 600; 
            font-size: 16px;
            box-shadow: 0 4px 12px rgba(30, 64, 175, 0.3);
            color: #fff !important;
          }
          .benefits-section { 
            margin: 15px 0; 
            padding: 20px; 
            background: #1e40af17; 
            border-radius: 8px;
          }
          .benefits-title { 
            font-weight: 600; 
            color: #333;
            font-size: 16px;
          }
          .benefits-list { 
            list-style: none; 
            padding: 0; 
            margin: 0;
          }
          .benefits-list li { 
         color: #333;
    padding-bottom: 5px;
    font-size: 14px;
    list-style: disc;
          }
          .benefits-list li::before { 
            content: '✓ '; 
            color: #1e40af; 
            font-weight: bold;
          }
          .call-to-action { 
            font-size: 16px; 
            font-weight: 500; 
            color: #333; 
            margin-top: 20px;
          }
          .team-signature { 
            margin-top: 10px; 
            font-size: 16px; 
            color: #333;
          }
          .website-link { 
               color: #1e40af !important;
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
            background: #003393; 
            color: white; 
            margin-top: 20px;
          }
          .footer-content { 
            display: flex; 
            padding: 20px;
          }
          .footer-section { 
            flex: 1; 
            margin: 0 15px;
            width: 33%;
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
            color: #C6C6C6; 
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
            width: 25px; 
            height: 25px; 
            margin-right: 10px; 
                margin-top: 10px;
    background: #fff;
    border-radius: 5px;
          }
          .contact-item .icon img{ 
           width: 18px;
    height: 18px;
    margin-right: 10px;
    padding: 4px;
          }
          .contact-item .text { 
            font-size: 14px;
          }
          .contact-item .text a{ 
           color: #fff;
    text-decoration: none;
    font-size: 16px;
          }
          .contact-item .subtext { 
            font-size: 12px; 
            color: #A8A8A8; 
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
          background: #0081E9;
          padding: 10px 35px;
            display: flex; 
            justify-content: space-between; 
            align-items: center;
          }
          .copyright { 
            font-size: 12px; 
            color: #fff;
            width: 70%;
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
            .icon-logo{
            margin-right:10px;}
            .icon-logo img{
           width:20px;
           height:20px;
            }
         
          @media (max-width: 600px) {
            .header { flex-direction: column; text-align: center; gap: 15px; }
            .hero-text { font-size: 24px; }
            .footer-content { flex-direction: column; }
            .footer-section { margin: 15px 0; }
            .footer-bottom { flex-direction: column; gap: 15px; text-align: center; }
              .footer-section { 
            flex: 1; 
            margin: 0 15px;
            width: 100%;
          }
          }
        </style>
      </head>
      <body>
        <div class="email-container">
          <!-- Header -->
          <div class="header">
            <div class="logo">
              <img src="https://ductarchitect.com/logo.png" alt="Duct Architect" class="logo-image" />               
            </div>
            <div class="header-tagline">
              All-in-One HVAC Project Management Software for Modern Contractors
            </div>
          </div>

          <!-- Hero Banner -->
          <div class="hero-banner">
            <div class="hero-text">
              CONFIRM YOUR EMAIL<br>AND START BUILDING
            </div>
          </div>

          <!-- Main Content -->
          <div class="content-card">
            <div class="greeting">Hi ${fullName},</div>
            <div class="main-text">
              Welcome to Duct Architect your all in one HVAC business management platform. Before you get started, please verify your email address so we can activate your account and secure your access.
            </div>
            
            <div class="verification-link-section">
              <a href="${verificationUrl}" class="verification-link"> Verification Link</a>
            </div>
            
            <div class="benefits-section">
              <div class="benefits-title">Once verified, you'll get full access to:</div>
              <ul class="benefits-list">
                <li>Smart duct design & heat load tools</li>
                <li>Project & team management</li>
                <li>Inventory, scheduling, and invoicing all in one place</li>
              </ul>
            </div>
            
            <div class="call-to-action">
              Let's get your HVAC operations running smarter.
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
                    <img src="https://ductarchitect.com/DuctArchiteclogo.png" alt="Duct Architect" class="logo-image" />
                  </div>
                </div>
                <div class="footer-description">
                  Trusted by over 5,000+ HVAC contractors worldwide. We're revolutionizing how professionals design, calculate, and manage HVAC projects.
                </div>
              </div>
              
              <div class="footer-section">
                <h3>Get in Touch</h3>
                <div class="contact-item">
                  <div class="icon"><img src="https://ductmaster.microlent.com//email.png" alt="email"  /></div>
                  <div>
                    <div class="text">support@ductarchitect.com</div>
                    <div class="subtext">We respond within 2 hours</div>
                  </div>
                </div>
                <div class="contact-item">
                  <div class="icon"><img src="https://ductmaster.microlent.com//call.png" alt="call"  /></div>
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
               <div class="icon-logo"> <img src="https://ductmaster.microlent.com//instagram.png" alt="instagram" class="logo-image" /></div>
               <div class="icon-logo"> <img src="https://ductmaster.microlent.com//linkedin.png" alt="linkedin" class="logo-image" /></div>
               <div class="icon-logo"> <img src="https://ductmaster.microlent.com//facebook.png" alt="facebook" class="logo-image" /></div>
               <div class="icon-logo"> <img src="https://ductmaster.microlent.com//youtube.png" alt="youtube" class="logo-image" /></div>
              </div>
            </div>
          </div>
        </div>
      </body>
      </html>
    `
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
      .trim()
  }

  /**
   * Verify email configuration by testing the connection
   */
  async verifyConnection(): Promise<boolean> {
    try {
      await this.transporter.verify()
      console.log('Email service connection verified successfully')
      return true
    } catch (error) {
      console.error('Email service connection failed:', error)
      return false
    }
  }

  /**
   * Generate contact us confirmation email HTML
   */
  private generateContactUsConfirmationHTML(contactData: {
    firstName: string
    lastName: string
    email: string
    phone?: string
    subject: string
    message?: string
    supportCenterUrl?: string
  }): string {
    const fullName = `${contactData.firstName} ${contactData.lastName}`.trim()
    return `
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="utf-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
        <title>We've Received Your Message - Duct Architect</title>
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
              max-width: 800px;
    margin: 0 auto;
    background-color: #fff;
          }
          .header { 
            background: white; 
            padding: 20px; 
            display: flex; 
            justify-content: space-between; 
            align-items: center;
          }
         .logo { 
          width: 50%;
          }
          .logo-image { 
               width: 80px;
    height: 60px;
            object-fit: contain;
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
           color: #000;
    font-size: 14px;
    text-align: start;
    max-width: 300px;
          }
           .hero-banner { 
            background: url('${process.env.NEXT_PUBLIC_APP_URL || 'https://ductarchitect.com'
      }/RECEIVED.png') right center/cover no-repeat;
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
    font-size: 35px;
    font-weight: bold;
    margin: auto;
          }
           .content-card { 
               background: white;
    margin: 20px;
    padding: 40px;
    border-radius: 8px;
    border: 1px solid #d9d9d9
          }
           .greeting { 
              font-size: 16px;
    color: #333;
          }
          .main-text { 
              font-size: 16px;
    color: #333;
          }
          .support-section { 
            margin: 10px 0; 
            padding: 20px; 
            background: #1e40af17; 
            border-radius: 8px;
            font-size: 16px;
          }
          .support-link { 
            color: #1e40af !important; 
            text-decoration: none; 
            font-weight: 600;
          }
          .support-link:hover { 
            text-decoration: underline;
          }
          .team-signature { 
            margin-top: 10px; 
            font-size: 16px; 
            color: #333;
          }
            .benefits-section { 
            margin: 15px 0; 
            padding: 20px; 
            border-radius: 8px;
          }
          .benefits-title { 
            font-weight: 600; 
            color: #333;
            font-size: 16px;
          }
          .benefits-list { 
            list-style: none; 
            padding: 0; 
            margin: 0;
          }
          .benefits-list li { 
         color: #333;
    padding-bottom: 5px;
    font-size: 14px;
    list-style: disc;
          }
         .website-link { 
               color: #1e40af !important;
    text-decoration: none;
    font-weight: 500;
          }
         .website-link a{ 
               color: #1e40af !important;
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
            background: #003393; 
            color: white; 
            margin-top: 20px;
          }
          .footer-content { 
            display: flex; 
            padding: 20px;
          }
          .footer-section { 
            flex: 1; 
            margin: 0 15px;
            width: 33%;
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
            color: #C6C6C6; 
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
            width: 25px; 
            height: 25px; 
            margin-right: 10px; 
                margin-top: 10px;
    background: #fff;
    border-radius: 5px;
          }
          .contact-item .icon img{ 
           width: 18px;
    height: 18px;
    margin-right: 10px;
    padding: 4px;
          }
          .contact-item .text { 
            font-size: 14px;
          }
          .contact-item .text a{ 
           color: #fff;
    text-decoration: none;
    font-size: 16px;
          }
          .contact-item .subtext { 
            font-size: 12px; 
            color: #A8A8A8; 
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
          background: #0081E9;
          padding: 10px 35px;
            display: flex; 
            justify-content: space-between; 
            align-items: center;
          }
          .copyright { 
            font-size: 12px; 
            color: #fff;
            width: 70%;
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
            .icon-logo{
            margin-right:10px;}
            .icon-logo img{
           width:20px;
           height:20px;
            }
          @media (max-width: 600px) {
            .header { flex-direction: column; text-align: center; gap: 15px; }
            .hero-text { font-size: 24px; }
            .footer-content { flex-direction: column; }
            .footer-section { margin: 15px 0; }
            .footer-bottom { flex-direction: column; gap: 15px; text-align: center; }
              .footer-section { 
            flex: 1; 
            margin: 0 15px;
            width: 100%;
          }
          }
        </style>
      </head>
      <body>
        <div class="email-container">
          <!-- Header -->
          <div class="header">
            <div class="logo">
               <img src="https://ductarchitect.com/logo.png" alt="Duct Architect" class="logo-image" />        
            </div>
            <div class="header-tagline">
              All-in-One HVAC Project Management Software for Modern Contractors
            </div>
          </div>

          <!-- Hero Banner -->
          <div class="hero-banner">
            <div class="hero-text">
              WE'VE RECEIVED<br>YOUR MESSAGE
            </div>
          </div>

          <!-- Main Content -->
          <div class="content-card">
            <div class="greeting">Hi ${fullName},</div>
            <div class="main-text">
              Thanks for getting in touch with Duct Architect. We've received your contact form submission and will get back to you within 24-48 hours.
            </div>
            
            <div class="benefits-section">
              <div class="benefits-title">Your Submission Details:</div>
              <ul class="benefits-list">
                <li><strong>Email:</strong> <span class="website-link">${contactData.email
      }</span></li>
                ${contactData.phone
        ? `<li><strong>Phone:</strong> ${contactData.phone}</li>`
        : ''
      }
                <li><strong>Subject:</strong> ${contactData.subject}</li>
                ${contactData.message
        ? `<li><strong>Your Message:</strong> ${contactData.message}</li>`
        : ''
      }
              </ul>
            </div>
            
            ${contactData.supportCenterUrl
        ? `
            <div class="support-section">
              In the meantime, you can explore our help resources here: <a href="${contactData.supportCenterUrl}" class="support-link"> Support Center</a>
            </div>
            `
        : ''
      }
            
            <div class="main-text">
              We appreciate your patience and look forward to assisting you.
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
                    <img src="https://ductarchitect.com/DuctArchiteclogo.png" alt="Duct Architect" class="logo-image" />
                  </div>
                </div>
                <div class="footer-description">
                  Trusted by over 5,000+ HVAC contractors worldwide. We're revolutionizing how professionals design, calculate, and manage HVAC projects.
                </div>
              </div>
              
              <div class="footer-section">
                <h3>Get in Touch</h3>
                <div class="contact-item">
                  <div class="icon"><img src="https://ductmaster.microlent.com//email.png" alt="email"  /></div>
                  <div>
                    <div class="text">support@ductarchitect.com</div>
                    <div class="subtext">We respond within 2 hours</div>
                  </div>
                </div>
                <div class="contact-item">
                  <div class="icon"><img src="https://ductmaster.microlent.com//call.png" alt="call"  /></div>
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
               <div class="icon-logo"> <img src="https://ductmaster.microlent.com//instagram.png" alt="instagram" class="logo-image" /></div>
               <div class="icon-logo"> <img src="https://ductmaster.microlent.com//linkedin.png" alt="linkedin" class="logo-image" /></div>
               <div class="icon-logo"> <img src="https://ductmaster.microlent.com//facebook.png" alt="facebook" class="logo-image" /></div>
               <div class="icon-logo"> <img src="https://ductmaster.microlent.com//youtube.png" alt="youtube" class="logo-image" /></div>
              </div>
            </div>
          </div>
        </div>
      </body>
      </html>
    `
  }

  /**
   * Send contact us confirmation email to customer
   */
  async sendContactUsConfirmation(contactData: {
    firstName: string
    lastName: string
    email: string
    phone?: string
    subject: string
    message?: string
    supportCenterUrl?: string
  }): Promise<boolean> {
    if (!this.isConfigured()) {
      console.warn('Email service not configured')
      return false
    }

    const subject = "We've Received Your Message - Duct Architect"
    const html = this.generateContactUsConfirmationHTML(contactData)

    return this.sendEmail({
      to: contactData.email,
      subject,
      html,
      isHtml: true
    })
  }

  /**
   * Check if email service is configured
   */
  private isConfigured(): boolean {
    return !!(this.config.auth.user && this.config.auth.pass)
  }

  /**
   * Generate payment reminder email HTML
   */
  private generatePaymentReminderHTML(data: {
    fullName: string
    planName: string
    amount: string
    dueDate?: string
    completePaymentUrl: string
  }): string {
    const appUrl =
      process.env.NEXT_PUBLIC_APP_URL || 'https://ductarchitect.com'
    return `
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="utf-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
        <title>Plan Renewal Reminder - Duct Architect</title>
        <style>
          body { font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; background: #0f172a; margin:0; padding:0; }
          .container { max-width: 640px; margin: 0 auto; background: #0f172a; color: #e5e7eb; }
          .header { background: #111827; padding: 16px 20px; display:flex; align-items:center; justify-content:space-between; }
          .brand { display:flex; align-items:center; gap:10px; }
          .brand img { width: 110px; height:auto; display:block; }
          .tagline { font-size: 12px; color:#9ca3af; text-align:right; }
          .hero { background:#1e40af url('${appUrl}/forgetPass2.png') center/cover no-repeat; height: 160px; display:flex; align-items:center; padding: 0 24px; }
          .hero h1 { color:#fff; font-size: 28px; font-weight: 800; line-height:1.2; letter-spacing: .5px; text-transform: uppercase; }
          .card { background:#111827; margin: 16px; border-radius: 8px; padding: 16px; border:1px solid #1f2937; }
          .card p { color:#e5e7eb; font-size:14px; line-height:1.7; }
          .note { display:flex; align-items:flex-start; gap:8px; margin: 12px 0; }
          .btn { display:inline-block; background:#2563eb; color:#fff !important; text-decoration:none; padding: 10px 16px; border-radius:6px; font-weight:600; }
          .muted { color:#9ca3af; font-size:12px; }
          .footer { background:#111827; padding: 24px 16px; margin-top: 8px; }
          .footer-grid { display:flex; gap:16px; }
          .col { flex:1; }
          .footer h4 { margin:0 0 8px; color:#fff; font-size:14px; }
          .footer p, .footer a { color:#cbd5e1; font-size:12px; text-decoration:none; }
          .footer .logo { margin-bottom: 8px; }
          .bottom { border-top:1px solid #1f2937; margin-top: 16px; padding-top: 12px; display:flex; justify-content:space-between; align-items:center; color:#94a3b8; font-size:12px; }
              .header { 
           background: #fff;
    padding: 20px;
    display: flex;
          }
          .logo { 
          width: 50%;
          }
          .logo-image { 
               width: 80px;
    height: 60px;
            object-fit: contain;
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
           color: #000;
    font-size: 14px;
    text-align: start;
    max-width: 300px;
          }
          .footer { 
            background: #003393; 
            color: white; 
            margin-top: 20px;
          }
          .footer-content { 
            display: flex; 
            padding: 20px;
          }
          .footer-section { 
            flex: 1; 
            margin: 0 15px;
            width: 33%;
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
            color: #C6C6C6; 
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
            width: 25px; 
            height: 25px; 
            margin-right: 10px; 
                margin-top: 10px;
    background: #fff;
    border-radius: 5px;
          }
          .contact-item .icon img{ 
           width: 18px;
    height: 18px;
    margin-right: 10px;
    padding: 4px;
          }
          .contact-item .text { 
            font-size: 14px;
          }
          .contact-item .text a{ 
           color: #fff;
    text-decoration: none;
    font-size: 16px;
          }
          .contact-item .subtext { 
            font-size: 12px; 
            color: #A8A8A8; 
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
          background: #0081E9;
          padding: 10px 35px;
            display: flex; 
            justify-content: space-between; 
            align-items: center;
          }
          .copyright { 
            font-size: 12px; 
            color: #fff;
            width: 70%;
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
            .icon-logo{
            margin-right:10px;}
            .icon-logo img{
           width:20px;
           height:20px;
            }
          @media (max-width: 640px){ .footer-grid{ flex-direction:column; } .hero{ height:140px } .hero h1{ font-size:22px } }
        </style>
      </head>
      <body>
        <div class="container">
         <!-- Header -->
          <div class="header">
            <div class="logo">
              <img src="https://ductarchitect.com/logo.png" alt="Duct Architect" class="logo-image" />               
            </div>
            <div class="header-tagline">
              All-in-One HVAC Project Management Software for Modern Contractors
            </div>
          </div>

          <div class="card">
            <p>Hi ${data.fullName},</p>
            <p>You started the process to upgrade to our <strong>${data.planName} plan</strong> but haven't completed the payment yet.</p>
            <div class="note">
              <div>
                <p><strong>Plan:</strong> ${data.planName}</p>
                <p><strong>Amount:</strong> ${data.amount}</p>
              </div>
            </div>
            <p>Please complete your payment to unlock all features and ensure uninterrupted access to your projects.</p>
            <p style="margin:16px 0;"><a class="btn" href="${data.completePaymentUrl}">Complete Payment Now</a></p>
            <p class="muted">If you have already completed the payment, please ignore this message.</p>
            <p class="muted">We appreciate your continued trust in Duct Architect.</p>
            <p class="muted">Smarter tools. Faster work. Better results.</p>
          </div>

          <!-- Footer -->
          <div class="footer">
            <div class="footer-content">
              <div class="footer-section">
                <div class="footer-logo">
                  <div class="logo">
                    <img src="https://ductarchitect.com/DuctArchiteclogo.png" alt="Duct Architect" class="logo-image" />
                  </div>
                </div>
                <div class="footer-description">
                  Trusted by over 5,000+ HVAC contractors worldwide. We're revolutionizing how professionals design, calculate, and manage HVAC projects.
                </div>
              </div>
              
              <div class="footer-section">
                <h3>Get in Touch</h3>
                <div class="contact-item">
                  <div class="icon"><img src="https://ductmaster.microlent.com//email.png" alt="email"  /></div>
                  <div>
                    <div class="text">support@ductarchitect.com</div>
                    <div class="subtext">We respond within 2 hours</div>
                  </div>
                </div>
                <div class="contact-item">
                  <div class="icon"><img src="https://ductmaster.microlent.com//call.png" alt="call"  /></div>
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
               <div class="icon-logo"> <img src="https://ductmaster.microlent.com//instagram.png" alt="instagram" class="logo-image" /></div>
               <div class="icon-logo"> <img src="https://ductmaster.microlent.com//linkedin.png" alt="linkedin" class="logo-image" /></div>
               <div class="icon-logo"> <img src="https://ductmaster.microlent.com//facebook.png" alt="facebook" class="logo-image" /></div>
               <div class="icon-logo"> <img src="https://ductmaster.microlent.com//youtube.png" alt="youtube" class="logo-image" /></div>
              </div>
            </div>
          </div>
        </div>
      </body>
      </html>
    `
  }

  /**
   * Send payment reminder email
   */
  async sendPaymentReminderEmail(data: {
    to: string
    fullName: string
    planName: string
    amount: number
    currencyCode?: string
    dueDate?: string
    planId: string
  }): Promise<boolean> {
    if (!this.isConfigured()) {
      console.warn('Email service not configured')
      return false
    }

    const { getCurrencySymbol } = await import('../utils/currency-utils')
    const symbol = getCurrencySymbol(data.currencyCode || 'USD')
    const amountText = `${symbol} ${new Intl.NumberFormat('en-US', {
      maximumFractionDigits: 2
    }).format(data.amount)}`
    const completePaymentUrl = `${process.env.NEXT_PUBLIC_APP_URL || 'https://ductarchitect.com'
      }/pricing?plan=${encodeURIComponent(data.planId)}`

    const html = this.generatePaymentReminderHTML({
      fullName: data.fullName,
      planName: data.planName,
      amount: amountText,
      dueDate: data.dueDate,
      completePaymentUrl
    })

    return this.sendEmail({
      to: data.to,
      subject: `Your ${data.planName} plan renewal is due`,
      html,
      isHtml: true
    })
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
      pass: process.env.SMTP_PASS || ''
    }
  }

  console.log('config', config)

  // Check if required configuration is present
  if (!config.auth.user || !config.auth.pass) {
    console.warn('Email service not configured: Missing SMTP credentials')
    return null
  }

  return new EmailService(config)
}

/**
 * Default email service instance
 */
export const emailService = createEmailService()
