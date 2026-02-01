
// Types for the hostel attendance system
export type House = 'Bendahara' | 'Laksamana' | 'Temenggong' | 'Syahbandar';

export type LateCategory = 'Latihan Sukan/Unit' | 'Masalah Kesihatan' | 'Terbabas Tidur' | 'Urusan Keluarga' | 'Lain-lain';

export interface Student {
  id: string;
  name: string;
  code: string;
  room: string;
  house: House;
  form: number;
  classLabel: string;
  imageUrl: string;
}

export interface AttendanceRecord {
  id: string;
  studentId: string;
  studentName: string;
  studentImageUrl: string;
  house: House;
  room: string; 
  form: number;
  classLabel: string;
  timestamp: string;
  reason: string;
  aiAnalysis?: string;
  aiCategory?: LateCategory; // Added AI category
}

export enum AppState {
  IDENTIFICATION = 'IDENTIFICATION',
  REASON_ENTRY = 'REASON_ENTRY',
  SUCCESS = 'SUCCESS',
  ADMIN_DASHBOARD = 'ADMIN_DASHBOARD',
  STUDENT_MANAGEMENT = 'STUDENT_MANAGEMENT'
}
