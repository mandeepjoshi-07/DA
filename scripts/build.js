const { execSync } = require('child_process');

console.log('Starting build process...');

try {
  // Run Next.js build
  const result = execSync('next build', { 
    stdio: 'inherit',
    cwd: process.cwd()
  });
  
  console.log('Build completed successfully');
  console.log(result.stdout);
} catch (error) {
  console.error('Build failed:', error.message);
  console.error(error.stderr);
  process.exit(1);
}
