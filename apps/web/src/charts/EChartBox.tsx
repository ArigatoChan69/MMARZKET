import React, { useEffect, useRef } from 'react';
import * as echarts from 'echarts';
import { useApp } from '../stores/appStore';

interface EChartBoxProps {
  option: Record<string, unknown>;
  height?: number;
  ariaLabel?: string;
}

export const EChartBox: React.FC<EChartBoxProps> = ({ option, height = 240, ariaLabel }) => {
  const ref = useRef<HTMLDivElement>(null);
  const { theme } = useApp();

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const chart = echarts.init(el, theme === 'dark' ? 'dark' : undefined, { renderer: 'svg' });
    chart.setOption({
      backgroundColor: 'transparent',
      textStyle: { fontFamily: "'Geist Sans', sans-serif" },
      ...option,
    } as echarts.EChartsOption);
    const ro = new ResizeObserver(() => chart.resize());
    ro.observe(el);
    return () => {
      ro.disconnect();
      chart.dispose();
    };
  }, [option, theme]);

  return (
    <div
      ref={ref}
      role="img"
      aria-label={ariaLabel ?? 'Financial chart'}
      className="w-full"
      style={{ height }}
    />
  );
};
