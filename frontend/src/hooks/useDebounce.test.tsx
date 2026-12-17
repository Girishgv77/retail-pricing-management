import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useDebounce } from './useDebounce';

describe('useDebounce', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('returns the latest value only after the delay has elapsed', () => {
    const { result, rerender } = renderHook(({ value }) => useDebounce(value, 400), { initialProps: { value: 'S' } });
    expect(result.current).toBe('S');

    rerender({ value: 'SK' });
    act(() => vi.advanceTimersByTime(399));
    expect(result.current).toBe('S');

    act(() => vi.advanceTimersByTime(1));
    expect(result.current).toBe('SK');
  });

  it('restarts the timer when the input changes before the delay', () => {
    const { result, rerender } = renderHook(({ value }) => useDebounce(value, 400), { initialProps: { value: 'S' } });
    rerender({ value: 'SK' });
    act(() => vi.advanceTimersByTime(250));
    rerender({ value: 'SKU' });
    act(() => vi.advanceTimersByTime(399));
    expect(result.current).toBe('S');
    act(() => vi.advanceTimersByTime(1));
    expect(result.current).toBe('SKU');
  });

  it('cleans up the pending timer when the hook unmounts', () => {
    const { unmount } = renderHook(() => useDebounce('SKU001', 400));
    expect(vi.getTimerCount()).toBe(1);
    unmount();
    expect(vi.getTimerCount()).toBe(0);
  });
});
