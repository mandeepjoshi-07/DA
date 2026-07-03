import Razorpay from "razorpay"

// Initialize Razorpay with keys from environment variables or fallback to test keys
const razorpay = new Razorpay({
  key_id: process.env.RAZORPAY_KEY_ID,
  key_secret: process.env.RAZORPAY_KEY_SECRET,
  headers: {
    "Content-Type": "application/json"
  }
})

// Pricing constants
export const PLAN_PRICES = {
  professional: {
    monthly: 7500,
    annual: 75000, // 10 months price for annual (2 months free)
  },
  enterprise: {
    monthly: 15000,
    annual: 150000, // 10 months price for annual (2 months free)
  },
}

export default razorpay
