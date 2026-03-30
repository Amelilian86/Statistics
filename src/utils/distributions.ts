import * as d3 from 'd3';

// Normal Distribution PDF
export function normalPdf(x: number, mean: number, stdDev: number): number {
  const exponent = -0.5 * Math.pow((x - mean) / stdDev, 2);
  return (1 / (stdDev * Math.sqrt(2 * Math.PI))) * Math.exp(exponent);
}

// Skew-Normal Distribution PDF
// alpha is the skewness parameter
export function skewNormalPdf(x: number, xi: number, omega: number, alpha: number): number {
  const z = (x - xi) / omega;
  const phi = (1 / Math.sqrt(2 * Math.PI)) * Math.exp(-0.5 * z * z);
  
  // CDF of standard normal
  return (2 / omega) * phi * Phi_std(z * alpha);
}

function erf(x: number): number {
  // Constants
  const a1 =  0.254829592;
  const a2 = -0.284496736;
  const a3 =  1.421413741;
  const a4 = -1.453152027;
  const a5 =  1.061405429;
  const p  =  0.3275911;

  // Save the sign of x
  const sign = (x < 0) ? -1 : 1;
  x = Math.abs(x);

  // A&S formula 7.1.26
  const t = 1.0 / (1.0 + p * x);
  const y = 1.0 - (((((a5 * t + a4) * t) + a3) * t + a2) * t + a1) * t * Math.exp(-x * x);

  return sign * y;
}

function Phi_std(x: number): number {
  return 0.5 * (1 + erf(x / Math.sqrt(2)));
}

// Generalized Normal Distribution PDF (for Kurtosis)
// beta is the shape parameter
export function generalizedNormalPdf(x: number, mu: number, alpha: number, beta: number): number {
  const gamma1 = gamma(1 / beta);
  const factor = beta / (2 * alpha * gamma1);
  const exponent = -Math.pow(Math.abs(x - mu) / alpha, beta);
  return factor * Math.exp(exponent);
}

// Simple Gamma function approximation (Lanczos)
function gamma(z: number): number {
  const g = 7;
  const p = [
    0.99999999999980993, 676.5203681218851, -1259.1392167224028,
    771.32342877765313, -176.61502916214059, 12.507343278686905,
    -0.13857109526572012, 9.9843695780195716e-6, 1.5056327351493116e-7
  ];
  if (z < 0.5) return Math.PI / (Math.sin(Math.PI * z) * gamma(1 - z));
  z -= 1;
  let x = p[0];
  for (let i = 1; i < g + 2; i++) x += p[i] / (z + i);
  const t = z + g + 0.5;
  return Math.sqrt(2 * Math.PI) * Math.pow(t, z + 0.5) * Math.exp(-t) * x;
}

// Helper to get mean=0, var=1 parameters for Skew-Normal
export function getSkewNormalParams(skewness: number): { xi: number, omega: number, alpha: number } {
  // This is an approximation. For skewness gamma, we find delta.
  // gamma = (4-pi)/2 * (delta * sqrt(2/pi))^3 / (1 - 2*delta^2/pi)^(3/2)
  // Let c = sqrt(2/pi)
  // gamma = (4-pi)/2 * (delta*c)^3 / (1 - delta^2*c^2)^(3/2)
  
  // We can solve this numerically or use a lookup/approximation.
  // For -0.99 to 0.99, it's monotonic.
  const c = Math.sqrt(2 / Math.PI);
  const factor = (4 - Math.PI) / 2;
  
  // Binary search for delta
  let low = -0.99, high = 0.99;
  let delta = 0;
  for (let i = 0; i < 20; i++) {
    delta = (low + high) / 2;
    const g = factor * Math.pow(delta * c, 3) / Math.pow(1 - delta * delta * c * c, 1.5);
    if (g < skewness) low = delta;
    else high = delta;
  }
  
  const alpha = delta / Math.sqrt(1 - delta * delta);
  const omega = 1 / Math.sqrt(1 - 2 * delta * delta / Math.PI);
  const xi = -omega * delta * c;
  
  return { xi, omega, alpha };
}

// Helper to get mean=0, var=1 parameters for Generalized Normal
export function getGeneralizedNormalParams(kurtosis: number): { mu: number, alpha: number, beta: number } {
  // Kurtosis K = Gamma(5/beta) * Gamma(1/beta) / Gamma(3/beta)^2
  // Normal (K=3) is beta=2.
  // We search for beta.
  
  let low = 0.5, high = 10;
  let beta = 2;
  for (let i = 0; i < 20; i++) {
    beta = (low + high) / 2;
    const k = (gamma(5 / beta) * gamma(1 / beta)) / Math.pow(gamma(3 / beta), 2);
    if (k > kurtosis) low = beta;
    else high = beta;
  }
  
  // Variance = alpha^2 * Gamma(3/beta) / Gamma(1/beta)
  // For var=1, alpha = sqrt(Gamma(1/beta) / Gamma(3/beta))
  const alpha = Math.sqrt(gamma(1 / beta) / gamma(3 / beta));
  const mu = 0;
  
  return { mu, alpha, beta };
}
