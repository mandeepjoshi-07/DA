// Mock payment implementation for development/testing
import { v4 as uuidv4 } from 'uuid';

interface OrderOptions {
  amount: number;
  currency: string;
  receipt: string;
  notes?: Record<string, any>;
}

interface PaymentResponse {
  id: string;
  order_id: string;
  amount: number;
  currency: string;
  status: string;
  created_at: number;
}

// Mock Razorpay implementation
class MockRazorpay {
  key_id: string;
  key_secret: string;

  constructor() {
    this.key_id = 'mock_key_id';
    this.key_secret = 'mock_key_secret';
  }

  orders = {
    create: async (options: OrderOptions) => {
      // Simulate API delay
      await new Promise(resolve => setTimeout(resolve, 500));
      
      // Generate a mock order ID
      const orderId = `order_${uuidv4().replace(/-/g, '')}`;
      
      return {
        id: orderId,
        entity: 'order',
        amount: options.amount,
        amount_paid: 0,
        amount_due: options.amount,
        currency: options.currency,
        receipt: options.receipt,
        status: 'created',
        attempts: 0,
        notes: options.notes || {},
        created_at: Math.floor(Date.now() / 1000)
      };
    }
  };

  payments = {
    fetch: async (paymentId: string) => {
      // Simulate API delay
      await new Promise(resolve => setTimeout(resolve, 500));
      
      return {
        id: paymentId,
        entity: 'payment',
        amount: 100000,
        currency: 'INR',
        status: 'captured',
        order_id: `order_${uuidv4().replace(/-/g, '')}`,
        method: 'card',
        card_id: null,
        bank: null,
        wallet: null,
        vpa: null,
        email: 'customer@example.com',
        contact: '+919999999999',
        notes: [],
        fee: 0,
        tax: 0,
        error_code: null,
        error_description: null,
        created_at: Math.floor(Date.now() / 1000)
      };
    }
  };
}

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
};

// Create mock instance
const mockRazorpay = new MockRazorpay();

export default mockRazorpay;
