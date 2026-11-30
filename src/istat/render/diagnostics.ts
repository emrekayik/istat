import type { Data } from "../internal/types";
import { normalQQPoints, regressionDiagnostics } from "../regression/diagnostics";
import { scatterToSvg, type SvgChartOptions } from "./svg";

export function residualPlotToSvg(x: Data, y: Data, options: SvgChartOptions = {}): string {
  const diagnostics = regressionDiagnostics(x, y);
  return scatterToSvg(diagnostics.fitted.map((value, i) => [value, diagnostics.residuals[i]!]),
    { title: "Residuals vs fitted", xLabel: "Fitted value", yLabel: "Residual", ...options });
}
export function qqPlotToSvg(data: Data, options: SvgChartOptions = {}): string {
  return scatterToSvg(normalQQPoints(data),
    { title: "Normal Q-Q plot", xLabel: "Theoretical normal quantile", yLabel: "Sample quantile", ...options });
}
