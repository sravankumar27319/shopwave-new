export interface EmailAttachment {
  filename: string;
  content: string | Buffer;
  contentType?: string | undefined;
}

export interface SendEmailOptions {
  to: string;
  subject: string;
  html: string;
  text: string;
  from?: string | undefined;
  attachments?: EmailAttachment[] | undefined;
}

export interface OrderItemEmailData {
  productName: string;
  sku?: string | null | undefined;
  imageUrl?: string | null | undefined;
  quantity: number;
  unitPrice: number;
  discountAmount?: number | undefined;
  subtotal: number;
}

export interface AddressEmailData {
  fullName: string;
  addressLine1: string;
  addressLine2?: string | null | undefined;
  city: string;
  state: string;
  postalCode: string;
  country: string;
}

export interface OrderConfirmationEmailData {
  customerName: string;
  customerEmail: string;
  orderNumber: string;
  orderDate: Date | string;
  items: OrderItemEmailData[];
  subtotal: number;
  discountAmount?: number | undefined;
  discountCode?: string | null | undefined;
  shippingAmount: number;
  taxAmount: number;
  totalAmount: number;
  address: AddressEmailData;
  paymentStatus: string;
  orderStatus: string;
  providerPaymentId?: string | null | undefined;
  paymentMethod?: string | null | undefined;
  trackingUrl?: string | undefined;
}

export interface WelcomeEmailData {
  customerName: string;
  customerEmail: string;
  verificationUrl?: string | undefined;
}

export interface PaymentPendingEmailData {
  customerName: string;
  customerEmail: string;
  orderNumber: string;
  totalAmount: number;
  items: OrderItemEmailData[];
  orderUrl?: string | undefined;
}

export interface OrderStatusEmailData {
  customerName: string;
  customerEmail: string;
  orderNumber: string;
  newStatus: string;
  trackingNumber?: string | null | undefined;
  carrier?: string | null | undefined;
  orderUrl?: string | undefined;
}

export interface PaymentSuccessEmailData {
  customerName: string;
  customerEmail: string;
  orderNumber: string;
  paymentAmount: number;
  paymentStatus: string;
  provider: string;
  paymentDate: Date | string;
}

export interface PaymentFailureEmailData {
  customerName?: string | undefined;
  customerEmail: string;
  orderNumber: string;
  paymentAmount: number;
  reason?: string | undefined;
}

export interface OrderCancelledEmailData {
  customerName: string;
  customerEmail: string;
  orderNumber: string;
  cancellationDate: Date | string;
  totalAmount: number;
}

export interface RefundEmailData {
  customerName: string;
  customerEmail: string;
  orderNumber: string;
  refundAmount: number;
  refundDate: Date | string;
  reason?: string | undefined;
}
