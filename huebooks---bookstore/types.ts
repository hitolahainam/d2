
export interface Category {
  id: string;
  name: string;
}

export interface Product {
  id: string; // Using ISBN as ID
  title: string;
  author: string;
  price: number;
  description: string;
  coverImage: string; // URL or base64 string
  categoryId: string;
  rating: number;
  stock: number;
  createdAt: string; 
}

export interface User {
  id: string;
  name: string;
  email: string;
  password?: string; // Should not be stored in plaintext in real apps
  role: 'customer' | 'admin';
}

export interface CartItem {
  product: Product;
  quantity: number;
}

export interface Order {
  id: string;
  userId: string | null;
  customerInfo: {
    name: string;
    phone: string;
    email: string;
    address: string;
    note: string;
  };
  items: CartItem[];
  subtotal: number;
  shippingFee: number;
  discount: number;
  total: number;
  paymentMethod: string;
  createdAt: string;
}
