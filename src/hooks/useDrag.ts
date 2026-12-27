import React from 'react';
import { PanResponder, Platform, type GestureResponderHandlers } from 'react-native';
import { attachDrag } from '../lib/drag';

export interface DragOptions {
  /** Smí tady tah začít? `x`, `y` je poloha prstu v okně; `el` je prvek pod ním (jen web). */
  accept?: (x: number, y: number, el: Element | null) => boolean;
  /** Směr už je jasný (`delta` = první pohyb): převzít tah? */
  claim?: (delta: number) => boolean;
  start: (at: number) => void;
  move: (delta: number, at: number) => void;
  /** rychlost prstu v bodech za sekundu */
  end: (velocity: number) => void;
  cancel: () => void;
}

/** Tah prstem v jedné ose. Na webu přes dotykové události, v nativní aplikaci přes PanResponder. */
export function useDrag(axis: 'x' | 'y', options: DragOptions, enabled = true) {
  const latest = React.useRef({ options, enabled });
  React.useEffect(() => {
    latest.current = { options, enabled };
  });

  const detachRef = React.useRef<() => void>(undefined);
  const attach = React.useCallback(
    (node: unknown) => {
      detachRef.current?.();
      detachRef.current = undefined;
      if (Platform.OS !== 'web' || !node || !enabled) return;
      const o = () => latest.current.options;
      detachRef.current = attachDrag(node as HTMLElement, axis, {
        accept: (el, t) => o().accept?.(t.clientX, t.clientY, el) ?? true,
        claim: (d) => o().claim?.(d) ?? true,
        start: (at) => o().start(at),
        move: (d, at) => o().move(d, at),
        end: (v) => o().end(v),
        cancel: () => o().cancel(),
      });
    },
    [axis, enabled],
  );

  // eslint-disable-next-line react-hooks/refs -- ref se čte jen v obsluze tažení, ne při vykreslení
  const [pan] = React.useState(() => {
    const o = () => latest.current.options;
    let from = 0;
    return PanResponder.create({
      onMoveShouldSetPanResponder: (_, g) => {
        const along = axis === 'x' ? g.dx : g.dy;
        const across = axis === 'x' ? g.dy : g.dx;
        return (
          latest.current.enabled &&
          Math.abs(along) > 8 &&
          Math.abs(along) > Math.abs(across) * 1.5 &&
          (o().accept?.(g.x0, g.y0, null) ?? true) &&
          (o().claim?.(along) ?? true)
        );
      },
      onPanResponderGrant: (_, g) => {
        from = axis === 'x' ? g.moveX : g.moveY;
        o().start(from);
      },
      onPanResponderMove: (_, g) => {
        const at = axis === 'x' ? g.moveX : g.moveY;
        o().move(at - from, at);
      },
      onPanResponderRelease: (_, g) => o().end((axis === 'x' ? g.vx : g.vy) * 1000),
      onPanResponderTerminate: () => o().cancel(),
    });
  });
  const panHandlers: Partial<GestureResponderHandlers> = Platform.OS === 'web' ? {} : pan.panHandlers;
  return { ref: attach, panHandlers };
}
