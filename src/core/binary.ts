import * as istat from "../istat";

export function applyBinaryOp(op: string, left: any, right: any): any {
  const isArrL = Array.isArray(left);
  const isArrR = Array.isArray(right);

  if (op === "*" && isArrL && isArrR) {
    return istat.matmul(left, right);
  }
  if (
    op === "/" &&
    isArrL &&
    isArrR &&
    isMatrixValue(left) &&
    isMatrixValue(right)
  ) {
    return istat.matmul(left, istat.inverse(right));
  }
  if (
    op === "^" &&
    isArrL &&
    isMatrixValue(left) &&
    typeof right === "number"
  ) {
    return istat.matrixPower(left, right);
  }

  // Vectorized element-wise operations
  if (isArrL && isArrR) {
    if (left.length !== right.length) {
      throw new RangeError(
        `Vector dimension mismatch: (${left.length}) vs (${right.length})`,
      );
    }
    return left.map((val: any, i: number) => applyBinaryOp(op, val, right[i]));
  }
  if (isArrL && !isArrR) {
    return left.map((val: any) => applyBinaryOp(op, val, right));
  }
  if (!isArrL && isArrR) {
    return right.map((val: any) => applyBinaryOp(op, left, val));
  }

  // Scalar operations
  switch (op) {
    case "+":
      return left + right;
    case "-":
      return left - right;
    case "*":
    case ".*":
      return left * right;
    case "/":
    case "./":
      return left / right;
    case "%":
      return left % right;
    case "^":
    case ".^":
      return Math.pow(left, right);
    case "==":
      return left === right ? 1 : 0;
    case "!=":
    case "~=":
      return left !== right ? 1 : 0;
    case "<":
      return left < right ? 1 : 0;
    case "<=":
      return left <= right ? 1 : 0;
    case ">":
      return left > right ? 1 : 0;
    case ">=":
      return left >= right ? 1 : 0;
    case "&&":
    case "&":
      return left && right ? 1 : 0;
    case "||":
    case "|":
      return left || right ? 1 : 0;
    default:
      throw new Error(`Unknown binary operator '${op}'`);
  }
}

function isMatrixValue(value: unknown[]): value is number[][] {
  return value.length > 0 && value.every((row) => Array.isArray(row));
}
