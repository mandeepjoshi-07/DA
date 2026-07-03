## Database Backup Cron (Every 3 Hours)

This project includes a Node.js cron service that backs up the MySQL database every 3 hours, compresses the dump to a ZIP with a timestamp, and cleans up backups older than 7 days.

### Configure Environment

Add the following to your environment (e.g., `.env.local` for local, server env vars for prod). You may define either a single `DATABASE_URL` or individual `DB_*` variables.

```
# Option A: Single DATABASE_URL (preferred)
# Example: mysql://user:pass@host:3306/database
DATABASE_URL=mysql://new_ductmaster:esh%40len%241@103.195.4.8:3306/new_admin_ductmaster

# Option B: Separate variables (used if DATABASE_URL not provided)
DB_HOST=localhost
DB_PORT=3306
DB_USER=root
DB_PASSWORD=your_password
DB_NAME=your_database
# Optional: where to store backups; default is ./backup
BACKUP_DIR=backup
```

Ensure `mysqldump` is installed and available in your PATH.

### Install Dependencies

These are already in package.json, but if needed:

```
npm install node-cron archiver
```

### Run the Cron Service

```
npm run cron:backup
```

This will:
- Create the `backup/` directory at the project root (if missing)
- Generate a database dump and compress it into `backup-YYYY-MM-DD-HH-mm.zip`
- Clean backup files older than 7 days
- Log to console and `backup/backup.log`

To keep it running in production, consider using a process manager like PM2:

```
pm2 start scripts/backup-cron.js --name db-backup
pm2 logs db-backup
```

# Duct Architect

A comprehensive HVAC duct design and project management platform.

## Features

- HVAC duct calculations and design
- Project management and collaboration
- Inventory and supplier management
- Maintenance tracking
- User management and authentication
- Email notifications and communications

## Email Service

The application includes a robust email service built with Nodemailer that supports:

- **Generic SMTP Support**: Works with any SMTP provider (Gmail, Outlook, Yahoo, custom servers)
- **Professional Templates**: Pre-built HTML email templates for common use cases
- **Password Reset**: Secure OTP delivery for password resets
- **Welcome Emails**: Automated welcome messages for new users
- **Error Handling**: Graceful fallbacks when email service is unavailable

### Quick Setup

1. **Install Dependencies**:
   ```bash
   npm install
   ```

2. **Configure Environment Variables**:
   Create a `.env` file with your SMTP settings:
   ```bash
   SMTP_HOST=smtp.gmail.com
   SMTP_PORT=587
   SMTP_SECURE=false
   SMTP_USER=your-email@gmail.com
   SMTP_PASS=your-app-password
   ```

3. **Test Email Configuration**:
   ```bash
   npm run test:email
   ```

For detailed email configuration instructions, see [EMAIL_CONFIGURATION.md](docs/EMAIL_CONFIGURATION.md).

## Getting Started

1. Clone the repository
2. Install dependencies: `npm install`
3. Set up environment variables
4. Run database migrations: `npm run db:migrate`
5. Start development server: `npm run dev`

### AI SQL Assistant Environment

Add the following to your `.env.local` (or server env):

```
# OpenAI API key for SQL generation
OPENAI_API_KEY=your_openai_key

# JWT secret for API authentication (already used project-wide)
JWT_SECRET=your_jwt_secret
```

## Development

- **Frontend**: Next.js 15 with React 19
- **Backend**: Next.js API routes with Prisma ORM
- **Database**: PostgreSQL
- **Authentication**: JWT with bcrypt
- **Email**: Nodemailer with generic SMTP support
- **Styling**: Tailwind CSS with shadcn/ui components

## API Documentation

- [Dashboard API Reference](docs/DASHBOARD_API_REFERENCE.md)
- [HVAC Calculations](docs/HVAC_CALCULATIONS.md)
- [Implementation Guide](docs/DASHBOARD_IMPLEMENTATION.md)

## Support

For support and questions, please refer to the documentation or create an issue in the repository.
