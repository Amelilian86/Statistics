import React, { useState, useEffect, useRef, useMemo } from 'react';
import * as d3 from 'd3';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Activity, 
  BarChart3, 
  ChevronRight, 
  Info, 
  Layers, 
  Maximize2, 
  Minimize2, 
  MoveHorizontal, 
  Zap 
} from 'lucide-react';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

import { 
  normalPdf, 
  skewNormalPdf, 
  generalizedNormalPdf, 
  getSkewNormalParams, 
  getGeneralizedNormalParams 
} from './utils/distributions';

function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

type Tab = 'variance' | 'skewness' | 'kurtosis';

export default function App() {
  const [activeTab, setActiveTab] = useState<Tab>('variance');
  const [mean, setMean] = useState(0);
  const [variance, setVariance] = useState(1);
  const [skewness, setSkewness] = useState(0);
  const [kurtosis, setKurtosis] = useState(3);
  
  const svgRef = useRef<SVGSVGElement>(null);
  const [dimensions, setDimensions] = useState({ width: 800, height: 400 });

  useEffect(() => {
    const handleResize = () => {
      if (window.innerWidth < 768) {
        setDimensions({ width: window.innerWidth - 40, height: 300 });
      } else {
        setDimensions({ width: Math.min(window.innerWidth - 300, 800), height: 400 });
      }
    };
    handleResize();
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  const data = useMemo(() => {
    const points = 200;
    const xRange = [-5, 5];
    const step = (xRange[1] - xRange[0]) / points;
    const result = [];

    if (activeTab === 'variance') {
      for (let x = xRange[0]; x <= xRange[1]; x += step) {
        result.push({ x, y: normalPdf(x, mean, Math.sqrt(variance)) });
      }
    } else if (activeTab === 'skewness') {
      const { xi, omega, alpha } = getSkewNormalParams(skewness);
      // Shift xi by mean to move the distribution
      for (let x = xRange[0]; x <= xRange[1]; x += step) {
        result.push({ x, y: skewNormalPdf(x, xi + mean, omega, alpha) });
      }
    } else if (activeTab === 'kurtosis') {
      const { mu, alpha, beta } = getGeneralizedNormalParams(kurtosis);
      for (let x = xRange[0]; x <= xRange[1]; x += step) {
        result.push({ x, y: generalizedNormalPdf(x, mu + mean, alpha, beta) });
      }
    }
    return result;
  }, [activeTab, mean, variance, skewness, kurtosis]);

  useEffect(() => {
    if (!svgRef.current) return;

    const svg = d3.select(svgRef.current);
    svg.selectAll("*").remove();

    const margin = { top: 40, right: 40, bottom: 40, left: 40 };
    const width = dimensions.width - margin.left - margin.right;
    const height = dimensions.height - margin.top - margin.bottom;

    const g = svg.append("g")
      .attr("transform", `translate(${margin.left},${margin.top})`);

    const x = d3.scaleLinear()
      .domain([-5, 5])
      .range([0, width]);

    const y = d3.scaleLinear()
      .domain([0, activeTab === 'kurtosis' && kurtosis > 5 ? 1.5 : 0.8])
      .range([height, 0]);

    // Axes
    g.append("g")
      .attr("transform", `translate(0,${height})`)
      .call(d3.axisBottom(x).ticks(10))
      .attr("class", "text-gray-400");

    g.append("g")
      .call(d3.axisLeft(y).ticks(5))
      .attr("class", "text-gray-400");

    // Grid lines
    g.append("g")
      .attr("class", "grid opacity-10")
      .attr("transform", `translate(0,${height})`)
      .call(d3.axisBottom(x).ticks(10).tickSize(-height).tickFormat(() => ""));

    g.append("g")
      .attr("class", "grid opacity-10")
      .call(d3.axisLeft(y).ticks(5).tickSize(-width).tickFormat(() => ""));

    // Mean line
    g.append("line")
      .attr("x1", x(mean))
      .attr("x2", x(mean))
      .attr("y1", 0)
      .attr("y2", height)
      .attr("stroke", "#ef4444")
      .attr("stroke-width", 2)
      .attr("stroke-dasharray", "4,4")
      .attr("opacity", 0.6);

    // 95% Confidence Interval for Variance
    if (activeTab === 'variance') {
      const z = 1.96;
      const stdDev = Math.sqrt(variance);
      const x95_low = mean - z * stdDev;
      const x95_high = mean + z * stdDev;

      const area = d3.area<{x: number, y: number}>()
        .x(d => x(d.x))
        .y0(height)
        .y1(d => y(d.y))
        .curve(d3.curveBasis);

      const data95 = data.filter(d => d.x >= x95_low && d.x <= x95_high);
      
      g.append("path")
        .datum(data95)
        .attr("fill", "#3b82f6")
        .attr("fill-opacity", 0.2)
        .attr("d", area);

      // Labels for 95%
      g.append("text")
        .attr("x", x(x95_high) + 5)
        .attr("y", height - 10)
        .attr("class", "text-[10px] fill-blue-500 font-medium")
        .text("95% 范围");
    }

    // Main curve
    const line = d3.line<{x: number, y: number}>()
      .x(d => x(d.x))
      .y(d => y(d.y))
      .curve(d3.curveBasis);

    g.append("path")
      .datum(data)
      .attr("fill", "none")
      .attr("stroke", "#3b82f6")
      .attr("stroke-width", 3)
      .attr("stroke-linejoin", "round")
      .attr("stroke-linecap", "round")
      .attr("d", line);

    // Mean marker
    const peakY = data.find(d => Math.abs(d.x - mean) < 0.05)?.y || 0;
    g.append("circle")
      .attr("cx", x(mean))
      .attr("cy", y(peakY))
      .attr("r", 4)
      .attr("fill", "#ef4444");

  }, [data, dimensions, activeTab, mean, variance, kurtosis]);

  return (
    <div className="min-h-screen bg-[#0a0a0a] text-gray-200 font-sans selection:bg-blue-500/30">
      {/* Header */}
      <header className="border-b border-white/10 bg-black/50 backdrop-blur-md sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-6 h-16 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 bg-blue-600 rounded-lg flex items-center justify-center shadow-lg shadow-blue-600/20">
              <Activity className="w-5 h-5 text-white" />
            </div>
            <h1 className="font-bold text-lg tracking-tight bg-gradient-to-r from-white to-gray-400 bg-clip-text text-transparent">
              统计学特征动态展示
            </h1>
          </div>
          <div className="hidden md:flex items-center gap-1 bg-white/5 p-1 rounded-full border border-white/10">
            {(['variance', 'skewness', 'kurtosis'] as Tab[]).map((tab) => (
              <button
                key={tab}
                onClick={() => setActiveTab(tab)}
                className={cn(
                  "px-4 py-1.5 rounded-full text-xs font-medium transition-all duration-200",
                  activeTab === tab 
                    ? "bg-blue-600 text-white shadow-md shadow-blue-600/20" 
                    : "text-gray-400 hover:text-white hover:bg-white/5"
                )}
              >
                {tab === 'variance' ? '方差与代表性' : tab === 'skewness' ? '偏度与对称性' : '峰度与厚尾性'}
              </button>
            ))}
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-6 py-8 grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* Left Column: Visualization */}
        <div className="lg:col-span-8 space-y-6">
          <div className="bg-white/5 border border-white/10 rounded-2xl p-6 relative overflow-hidden group">
            <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-blue-600 to-purple-600 opacity-50" />
            
            <div className="flex items-center justify-between mb-6">
              <div>
                <h2 className="text-xl font-semibold text-white flex items-center gap-2">
                  {activeTab === 'variance' && <Layers className="w-5 h-5 text-blue-500" />}
                  {activeTab === 'skewness' && <MoveHorizontal className="w-5 h-5 text-purple-500" />}
                  {activeTab === 'kurtosis' && <Zap className="w-5 h-5 text-yellow-500" />}
                  {activeTab === 'variance' ? '数据分布与均值代表性' : activeTab === 'skewness' ? '分布偏斜程度展示' : '峰值高低与尾部特征'}
                </h2>
                <p className="text-sm text-gray-400 mt-1">
                  {activeTab === 'variance' ? '观察方差如何影响均值对整体数据的代表性' : activeTab === 'skewness' ? '观察分布的“尾巴”如何随偏度系数变化' : '观察分布的尖锐程度与极端值的多寡'}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <div className="px-3 py-1 bg-blue-500/10 border border-blue-500/20 rounded-md text-[10px] font-mono text-blue-400 uppercase tracking-wider">
                  Live View
                </div>
              </div>
            </div>

            <div className="relative bg-black/40 rounded-xl border border-white/5 p-4 flex justify-center items-center">
              <svg 
                ref={svgRef} 
                width={dimensions.width} 
                height={dimensions.height}
                className="max-w-full"
              />
              
              {/* Floating Stats */}
              <div className="absolute top-8 right-8 space-y-2">
                <div className="bg-black/60 backdrop-blur-md border border-white/10 p-3 rounded-lg min-w-[120px]">
                  <div className="text-[10px] text-gray-500 uppercase font-bold tracking-widest mb-1">均值 (Mean)</div>
                  <div className="text-xl font-mono text-white">{mean.toFixed(2)}</div>
                </div>
                <div className="bg-black/60 backdrop-blur-md border border-white/10 p-3 rounded-lg min-w-[120px]">
                  <div className="text-[10px] text-gray-500 uppercase font-bold tracking-widest mb-1">
                    {activeTab === 'variance' ? '方差 (Variance)' : activeTab === 'skewness' ? '偏度 (Skewness)' : '峰度 (Kurtosis)'}
                  </div>
                  <div className="text-xl font-mono text-blue-400">
                    {activeTab === 'variance' ? variance.toFixed(2) : activeTab === 'skewness' ? skewness.toFixed(2) : kurtosis.toFixed(2)}
                  </div>
                </div>
              </div>
            </div>

            {/* Educational Overlay */}
            <div className="mt-6 p-4 bg-blue-500/5 border border-blue-500/10 rounded-xl">
              <div className="flex gap-3">
                <Info className="w-5 h-5 text-blue-500 shrink-0 mt-0.5" />
                <div className="text-sm leading-relaxed text-gray-300">
                  <AnimatePresence mode="wait">
                    {activeTab === 'variance' && (
                      <motion.p
                        key="v"
                        initial={{ opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -10 }}
                      >
                        方差越小，数据越“紧密团结”在均值附近，均值代表性越高。
                        随着方差增大，95%的数据范围（蓝色区域）不断扩张，均值老大对其它数据的代表性就变差了。
                      </motion.p>
                    )}
                    {activeTab === 'skewness' && (
                      <motion.p
                        key="s"
                        initial={{ opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -10 }}
                      >
                        偏度描述分布的偏斜程度。注意：偏是指“尾巴”长短。
                        左偏（负偏）尾巴在左边，右偏（正偏）尾巴在右边。
                        偏度越接近0，分布越接近正态分布，均值代表性越好。
                      </motion.p>
                    )}
                    {activeTab === 'kurtosis' && (
                      <motion.p
                        key="k"
                        initial={{ opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -10 }}
                      >
                        峰度表征分布在均值处的尖锐程度。峰度等于3为正态分布。
                        峰度越高，数据越围绕均值，代表性越好。
                        更重要的是，峰度反映了“厚尾性”：峰度小于3时，尾巴较厚，极端值（如自然灾害）较多。
                      </motion.p>
                    )}
                  </AnimatePresence>
                </div>
              </div>
            </div>
          </div>

          {/* Bottom Grid: Dimensionality Reduction Intro */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="bg-white/5 border border-white/10 rounded-2xl p-6">
              <div className="w-10 h-10 bg-purple-500/10 rounded-lg flex items-center justify-center mb-4">
                <BarChart3 className="w-6 h-6 text-purple-500" />
              </div>
              <h3 className="text-lg font-semibold text-white mb-2">数据降维的本质</h3>
              <p className="text-sm text-gray-400 leading-relaxed">
                通过描述性统计（均值、方差等），我们将海量数据压缩为几个关键特征数。
                这本质上是一种“降维”，让我们能快速抓住数据的核心特征。
              </p>
            </div>
            <div className="bg-white/5 border border-white/10 rounded-2xl p-6">
              <div className="w-10 h-10 bg-yellow-500/10 rounded-lg flex items-center justify-center mb-4">
                <Zap className="w-6 h-6 text-yellow-500" />
              </div>
              <h3 className="text-lg font-semibold text-white mb-2">极值统计的应用</h3>
              <p className="text-sm text-gray-400 leading-relaxed">
                在自然灾害研究中，我们特别关注分布的“尾部”。
                厚尾分布意味着虽然极端事件发生概率低，但一旦发生，影响巨大。
              </p>
            </div>
          </div>
        </div>

        {/* Right Column: Controls */}
        <div className="lg:col-span-4 space-y-6">
          <div className="bg-white/5 border border-white/10 rounded-2xl p-6 sticky top-24">
            <h3 className="text-lg font-semibold text-white mb-6 flex items-center gap-2">
              <Activity className="w-4 h-4 text-blue-500" />
              参数调节面板
            </h3>

            <div className="space-y-8">
              {/* Mean Slider */}
              <div className="space-y-4">
                <div className="flex justify-between items-center">
                  <label className="text-sm font-medium text-gray-300">均值 (Mean)</label>
                  <span className="text-xs font-mono text-red-400 bg-red-500/10 px-2 py-0.5 rounded">
                    {mean.toFixed(2)}
                  </span>
                </div>
                <input 
                  type="range" 
                  min="-3" 
                  max="3" 
                  step="0.1" 
                  value={mean}
                  onChange={(e) => setMean(parseFloat(e.target.value))}
                  className="w-full h-1.5 bg-gray-700 rounded-lg appearance-none cursor-pointer accent-red-600"
                />
                <div className="flex justify-between text-[10px] text-gray-500 font-mono">
                  <span>-3.0</span>
                  <span>0 (中心)</span>
                  <span>3.0</span>
                </div>
              </div>

              {/* Variance Slider */}
              <div className={cn("space-y-4", activeTab !== 'variance' && "opacity-40 pointer-events-none")}>
                <div className="flex justify-between items-center">
                  <label className="text-sm font-medium text-gray-300">方差 (Variance)</label>
                  <span className="text-xs font-mono text-blue-400 bg-blue-500/10 px-2 py-0.5 rounded">
                    {variance.toFixed(2)}
                  </span>
                </div>
                <input 
                  type="range" 
                  min="0.2" 
                  max="4" 
                  step="0.1" 
                  value={variance}
                  onChange={(e) => setVariance(parseFloat(e.target.value))}
                  className="w-full h-1.5 bg-gray-700 rounded-lg appearance-none cursor-pointer accent-blue-600"
                />
                <div className="flex justify-between text-[10px] text-gray-500 font-mono">
                  <span>0.2 (集中)</span>
                  <span>4.0 (分散)</span>
                </div>
              </div>

              {/* Skewness Slider */}
              <div className={cn("space-y-4", activeTab !== 'skewness' && "opacity-40 pointer-events-none")}>
                <div className="flex justify-between items-center">
                  <label className="text-sm font-medium text-gray-300">偏度 (Skewness)</label>
                  <span className="text-xs font-mono text-purple-400 bg-purple-500/10 px-2 py-0.5 rounded">
                    {skewness.toFixed(2)}
                  </span>
                </div>
                <input 
                  type="range" 
                  min="-0.9" 
                  max="0.9" 
                  step="0.05" 
                  value={skewness}
                  onChange={(e) => setSkewness(parseFloat(e.target.value))}
                  className="w-full h-1.5 bg-gray-700 rounded-lg appearance-none cursor-pointer accent-purple-600"
                />
                <div className="flex justify-between text-[10px] text-gray-500 font-mono">
                  <span>-0.9 (左偏)</span>
                  <span>0 (对称)</span>
                  <span>0.9 (右偏)</span>
                </div>
              </div>

              {/* Kurtosis Slider */}
              <div className={cn("space-y-4", activeTab !== 'kurtosis' && "opacity-40 pointer-events-none")}>
                <div className="flex justify-between items-center">
                  <label className="text-sm font-medium text-gray-300">峰度 (Kurtosis)</label>
                  <span className="text-xs font-mono text-yellow-400 bg-yellow-500/10 px-2 py-0.5 rounded">
                    {kurtosis.toFixed(2)}
                  </span>
                </div>
                <input 
                  type="range" 
                  min="1.5" 
                  max="10" 
                  step="0.1" 
                  value={kurtosis}
                  onChange={(e) => setKurtosis(parseFloat(e.target.value))}
                  className="w-full h-1.5 bg-gray-700 rounded-lg appearance-none cursor-pointer accent-yellow-600"
                />
                <div className="flex justify-between text-[10px] text-gray-500 font-mono">
                  <span>1.5 (平峰)</span>
                  <span>3.0 (正态)</span>
                  <span>10.0 (尖峰)</span>
                </div>
              </div>
            </div>

            {/* Quick Actions */}
            <div className="mt-10 pt-6 border-t border-white/10 space-y-3">
              <button 
                onClick={() => {
                  setMean(0);
                  setVariance(1);
                  setSkewness(0);
                  setKurtosis(3);
                }}
                className="w-full py-2 bg-white/5 hover:bg-white/10 border border-white/10 rounded-xl text-xs font-medium text-gray-300 transition-all flex items-center justify-center gap-2"
              >
                <Zap className="w-3 h-3" />
                重置为标准正态分布
              </button>
            </div>
          </div>

          {/* Teacher's Note */}
          <div className="bg-gradient-to-br from-blue-600/20 to-purple-600/20 border border-blue-500/20 rounded-2xl p-6">
            <h4 className="text-sm font-bold text-white mb-3 flex items-center gap-2">
              <Info className="w-4 h-4" />
              教师寄语
            </h4>
            <p className="text-xs text-blue-200/70 leading-relaxed italic">
              “方差小，说明数据紧密团结在以均值为核心的位置附近；方差大，说明队伍散了，均值老大的代表性就差了。偏度和峰度则进一步告诉我们，分布的形状如何决定了极端事件的风险。”
            </p>
          </div>
        </div>
      </main>
    </div>
  );
}
