export type Role = 'admin' | 'auditor' | 'technician';

export interface User {
  id: number;
  username: string;
  role: Role;
  is_active: boolean;
  date_joined: string;
  last_login: string | null;
}

export interface Pallet {
  id: number;
  pallet_number: string;
  barcode: string;
  product_name: string;
  quantity: number;
  location: string;
  status: 'in_stock' | 'dispatched';
  loaded_at: string;
  loaded_by: string | null;
  unloaded_at: string | null;
  unloaded_by: string | null;
}

export interface Cell {
  code: string;
  column: string;
  row: number;
  kind: 'transfer' | 'storage';
  status: 'transfer' | 'occupied' | 'free';
  pallet: Pallet | null;
}

export interface Floor {
  locations: Cell[];
  summary: { capacity: number; occupied: number; free: number };
  server_time: string;
}

export interface Movement {
  id: number;
  action: 'load' | 'unload';
  pallet_number: string;
  product_name: string;
  location: string;
  username: string;
  created_at: string;
}

export interface Shuttle {
  code: string;
  name: string;
  status: string;
  status_label: string;
  battery_percent: number;
  position: string | null;
  updated_at: string;
}

export interface Dashboard {
  capacity: number;
  occupied: number;
  free: number;
  units_in_stock: number;
  history: { date: string; occupied: number; free: number; live: boolean }[];
  history_definition: string;
  stock_age: { key: string; label: string; count: number }[];
  by_row: { row: number; capacity: number; occupied: number }[];
  oldest: { pallet_number: string; location: string; loaded_at: string } | null;
}

export interface LoadInput {
  pallet_number: string;
  barcode: string;
  product_name: string;
  quantity: string | number;
  location: string;
}
