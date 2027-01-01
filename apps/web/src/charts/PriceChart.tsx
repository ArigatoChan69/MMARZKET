import React, { useEffect, useRef } from 'react';
import {
  createChart,
  CandlestickSeries,
  HistogramSeries,
  LineSeries,
  ColorType,
  LineStyle,
} from 'lightweight-charts';
import { OhlcvBar } from '../types/snapshot';
import { useApp } from '../stores/appStore';

interface PriceChartProps {
  bars: OhlcvBar[];
  height?: number;
  showSma50?: boolean;
  showSma200?: boolean;
  showEma21?: boolean;
  supportLevels?: number[];
  resistanceLevels?: number[];
  fairValueLine?: number | null;
}

function calcSma(bars: OhlcvBar[], period: number) {
  const out: { time: string; value: number }[] = [];
  let sum = 0;
  for (let i = 0; i < bars.length; i++) {
    sum += bars[i]!.close;
    if (i >= period) sum -= bars[i - period]!.close;
    if (i >= period - 1) {
      out.push({ time: bars[i]!.date, value: Math.round((sum / period) * 100) / 100 });
    }
  }
  return out;
}

function calcEma(bars: OhlcvBar[], period: number) {
  if (bars.length === 0) return [];
  const k = 2 / (period + 1);
  let prev = bars[0]!.close;
  return bars.map((b, i) => {
    if (i > 0) prev = b.close * k + prev * (1 - k);
    return { time: b.date, value: Math.round(prev * 100) / 100 };
  });
}

export const PriceChart: React.FC<PriceChartProps> = ({
  bars,
  height = 360,
  showSma50 = true,
  showSma200 = true,
  showEma21 = false,
  supportLevels = [],
  resistanceLevels = [],
  fairValueLine = null,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const { theme } = useApp();

  useEffect(() => {
    const el = containerRef.current;
    if (!el || bars.length === 0) return;

    const isDark = theme === 'dark';
    const chart = createChart(el, {
      width: el.clientWidth,
      height,
      layout: {
        background: { type: ColorType.Solid, color: isDark ? '#141918' : '#FFFFFF' },
        textColor: isDark ? '#97A59E' : '#66716B',
        fontFamily: "'Geist Mono', monospace",
        fontSize: 11,
      },
      grid: {
        vertLines: { color: isDark ? '#1F2724' : '#EEF1EE' },
        horzLines: { color: isDark ? '#1F2724' : '#EEF1EE' },
      },
      rightPriceScale: {
        borderColor: isDark ? '#28312D' : '#E2E6E3',
      },
      timeScale: {
        borderColor: isDark ? '#28312D' : '#E2E6E3',
        timeVisible: false,
      },
      crosshair: {
        vertLine: { color: isDark ? '#52C89A' : '#126B50', width: 1, style: LineStyle.Dashed },
        horzLine: { color: isDark ? '#52C89A' : '#126B50', width: 1, style: LineStyle.Dashed },
      },
    });

    const candleSeries = chart.addSeries(CandlestickSeries, {
      upColor: isDark ? '#47D19A' : '#087A55',
      downColor: isDark ? '#E86A70' : '#B83D42',
      borderVisible: false,
      wickUpColor: isDark ? '#47D19A' : '#087A55',
      wickDownColor: isDark ? '#E86A70' : '#B83D42',
    });

    candleSeries.setData(
      bars.map((b) => ({
        time: b.date,
        open: b.open,
        high: b.high,
        low: b.low,
        close: b.close,
      }))
    );

    const volSeries = chart.addSeries(HistogramSeries, {
      priceFormat: { type: 'volume' },
      priceScaleId: '',
    });
    volSeries.priceScale().applyOptions({
      scaleMargins: { top: 0.82, bottom: 0 },
    });
    volSeries.setData(
      bars.map((b) => ({
        time: b.date,
        value: b.volume,
        color:
          b.close >= b.open
            ? isDark
              ? 'rgba(71, 209, 154, 0.25)'
              : 'rgba(8, 122, 85, 0.2)'
            : isDark
              ? 'rgba(232, 106, 112, 0.25)'
              : 'rgba(184, 61, 66, 0.2)',
      }))
    );

    if (showEma21) {
      const s = chart.addSeries(LineSeries, { color: '#A16A12', lineWidth: 1, priceLineVisible: false });
      s.setData(calcEma(bars, 21));
    }
    if (showSma50) {
      const s = chart.addSeries(LineSeries, { color: '#2563EB', lineWidth: 1, priceLineVisible: false });
      s.setData(calcSma(bars, 50));
    }
    if (showSma200) {
      const s = chart.addSeries(LineSeries, { color: '#64748B', lineWidth: 2, priceLineVisible: false });
      s.setData(calcSma(bars, 200));
    }

    for (const sup of supportLevels.slice(0, 2)) {
      candleSeries.createPriceLine({
        price: sup,
        color: isDark ? '#47D19A' : '#087A55',
        lineWidth: 1,
        lineStyle: LineStyle.Dotted,
        axisLabelVisible: true,
        title: 'Support',
      });
    }
    for (const res of resistanceLevels.slice(0, 2)) {
      candleSeries.createPriceLine({
        price: res,
        color: isDark ? '#E86A70' : '#B83D42',
        lineWidth: 1,
        lineStyle: LineStyle.Dotted,
        axisLabelVisible: true,
        title: 'Resistance',
      });
    }
    if (fairValueLine && fairValueLine > 0) {
      candleSeries.createPriceLine({
        price: fairValueLine,
        color: isDark ? '#52C89A' : '#126B50',
        lineWidth: 1,
        lineStyle: LineStyle.Dashed,
        axisLabelVisible: true,
        title: 'Base DCF',
      });
    }

    chart.timeScale().fitContent();

    const ro = new ResizeObserver(() => {
      if (el.clientWidth > 0) {
        chart.applyOptions({ width: el.clientWidth });
      }
    });
    ro.observe(el);

    return () => {
      ro.disconnect();
      chart.remove();
    };
  }, [bars, height, showSma50, showSma200, showEma21, supportLevels, resistanceLevels, fairValueLine, theme]);

  if (bars.length === 0) {
    return (
      <div
        className="flex items-center justify-center border border-[var(--border)] rounded text-[12px] text-[var(--ink-secondary)]"
        style={{ height }}
      >
        Loading reference OHLCV series...
      </div>
    );
  }

  return <div ref={containerRef} className="w-full" style={{ height }} />;
};
