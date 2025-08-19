/**
 * Shared code between client and server
 * Useful to share types between client and server
 * and/or small pure JS functions that can be used on both client and server
 */

/**
 * Example response type for /api/demo
 */
export interface DemoResponse {
  message: string;
}

/**
 * Volume calculation API types
 */
export interface VolumeCalculationResponse {
  success: boolean;
  fileName: string;
  fileSize: number;
  volume: number;
  unit: string;
  method: 'calculated' | 'estimated';
  error?: string;
  message?: string;
}
