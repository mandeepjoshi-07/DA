import crypto from 'crypto'

// Generate secure token for public PDF download
export function generateDownloadToken(purchaseOrderId: string): string {
  const secret = process.env.JWT_SECRET || 'your-super-secret-jwt-key'
  const data = `${purchaseOrderId}-${secret}`
  const hash = crypto.createHash('sha256').update(data).digest('hex')
  // Include purchase order ID in token for easy extraction
  return `${purchaseOrderId}:${hash.substring(0, 32)}`
}

// Verify download token
export function verifyDownloadToken(token: string, purchaseOrderId: string): boolean {
  try {
    const [id, hash] = token.split(':')
    if (id !== purchaseOrderId) return false
    
    const secret = process.env.JWT_SECRET || 'your-super-secret-jwt-key'
    const data = `${purchaseOrderId}-${secret}`
    const expectedHash = crypto.createHash('sha256').update(data).digest('hex')
    
    return hash === expectedHash.substring(0, 32)
  } catch {
    return false
  }
}

