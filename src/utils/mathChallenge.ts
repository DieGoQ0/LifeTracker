export interface MathProblem {
  question: string;
  answer: number;
}

function randInt(min: number, max: number): number {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

export const MATH_LEVEL_META: Record<
  number,
  { label: string; example: string; color: string }
> = {
  1: { label: 'Muy fácil', example: '4 + 7', color: '#3ddc97' },
  2: { label: 'Fácil', example: '15 − 6', color: '#7ee081' },
  3: { label: 'Normal', example: '28 + 19', color: '#ffe14d' },
  4: { label: 'Media', example: '8 × 7', color: '#ffbe3d' },
  5: { label: 'Difícil', example: '9 × 6 + 17', color: '#ff8a5b' },
  6: { label: 'Experto', example: '13 × 7 − 24', color: '#ff595e' },
};

export function clampMathLevel(level: number): number {
  return Math.max(1, Math.min(6, Math.round(level || 3)));
}

export function generateMathProblem(rawLevel: number): MathProblem {
  const level = clampMathLevel(rawLevel);

  if (level === 1) {
    const a = randInt(2, 12);
    const b = randInt(2, 12);
    return { question: `${a} + ${b}`, answer: a + b };
  }

  if (level === 2) {
    if (Math.random() < 0.5) {
      const a = randInt(5, 19);
      const b = randInt(4, 18);
      return { question: `${a} + ${b}`, answer: a + b };
    }
    const a = randInt(10, 24);
    const b = randInt(3, Math.min(14, a - 1));
    return { question: `${a} − ${b}`, answer: a - b };
  }

  if (level === 3) {
    if (Math.random() < 0.55) {
      const a = randInt(15, 59);
      const b = randInt(12, 48);
      return { question: `${a} + ${b}`, answer: a + b };
    }
    const a = randInt(35, 89);
    const b = randInt(14, 34);
    return { question: `${a} − ${b}`, answer: a - b };
  }

  if (level === 4) {
    const a = randInt(3, 12);
    const b = randInt(3, 9);
    return { question: `${a} × ${b}`, answer: a * b };
  }

  if (level === 5) {
    const a = randInt(4, 11);
    const b = randInt(3, 9);
    const prod = a * b;
    if (Math.random() < 0.55) {
      const c = randInt(8, 29);
      return { question: `${a} × ${b} + ${c}`, answer: prod + c };
    }
    const c = randInt(6, Math.max(8, Math.min(25, prod - 2)));
    return { question: `${a} × ${b} − ${c}`, answer: prod - c };
  }

  // level 6
  const a = randInt(8, 15);
  const b = randInt(4, 11);
  const prod = a * b;
  if (Math.random() < 0.5) {
    const c = randInt(15, 45);
    return { question: `${a} × ${b} + ${c}`, answer: prod + c };
  }
  const c = randInt(12, Math.max(15, Math.min(40, prod - 3)));
  return { question: `${a} × ${b} − ${c}`, answer: prod - c };
}
