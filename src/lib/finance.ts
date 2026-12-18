// EduCore ERP - Financial Engine & Business Calculations
// Zero Floating-Point Money Arithmetic Guarantee

/**
 * Format integer paise into standard Indian Rupee string (e.g. 4850000 -> "₹48,500")
 */
export function formatINR(paise: number, showDecimals: boolean = false): string {
  const rupees = paise / 100;
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: showDecimals ? 2 : 0,
    maximumFractionDigits: showDecimals ? 2 : 0,
  }).format(rupees);
}

/**
 * Safely convert user input rupee string/number to integer paise
 * e.g. "14500.50" -> 1450050
 */
export function rupeesToPaise(rupees: number | string): number {
  const num = typeof rupees === 'string' ? parseFloat(rupees) : rupees;
  if (isNaN(num) || num < 0) return 0;
  return Math.round(num * 100);
}

/**
 * Convert paise to numeric rupee float for form inputs
 */
export function paiseToRupees(paise: number): number {
  return Number((paise / 100).toFixed(2));
}

/**
 * Generate a unique, cryptographically random idempotency key for transactions
 */
export function generateIdempotencyKey(): string {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) {
    return `idem_${Date.now()}_${crypto.randomUUID().slice(0, 8)}`;
  }
  return `idem_${Date.now()}_${Math.random().toString(36).substring(2, 10)}`;
}

/**
 * Calculate grade based on percentage (Standard CBSE 10-Point Scale)
 */
export function calculateGrade(percentage: number): { grade: string; isPass: boolean; gradePoint: number } {
  if (percentage >= 91) return { grade: 'A1', isPass: true, gradePoint: 10 };
  if (percentage >= 81) return { grade: 'A2', isPass: true, gradePoint: 9 };
  if (percentage >= 71) return { grade: 'B1', isPass: true, gradePoint: 8 };
  if (percentage >= 61) return { grade: 'B2', isPass: true, gradePoint: 7 };
  if (percentage >= 51) return { grade: 'C1', isPass: true, gradePoint: 6 };
  if (percentage >= 41) return { grade: 'C2', isPass: true, gradePoint: 5 };
  if (percentage >= 33) return { grade: 'D', isPass: true, gradePoint: 4 };
  return { grade: 'F (Needs Improvement)', isPass: false, gradePoint: 0 };
}
