import React from 'react';
import { Platform, View, type GestureResponderEvent, type ViewProps } from 'react-native';
import { attachPinch, type PinchHandlers } from '../lib/pinch';

type Node = React.ComponentRef<typeof View>;

/** Přiblížení dvěma prsty. Na webu přes události prohlížeče, v nativní aplikaci přes dotyky z React Native. */
export function usePinch(handlers: PinchHandlers) {
  const latest = React.useRef(handlers);
  React.useLayoutEffect(() => {
    latest.current = handlers;
  });

  const node = React.useRef<Node>(null);
  const detach = React.useRef<() => void>(undefined);
  const ref = React.useCallback((n: Node | null) => {
    node.current = n;
    detach.current?.();
    detach.current = undefined;
    if (Platform.OS !== 'web' || !n) return;
    detach.current = attachPinch(n as unknown as HTMLElement, {
      start: (x) => latest.current.start(x),
      move: (s, x) => latest.current.move(s, x),
    });
  }, []);

  const native = React.useRef({ from: 0, left: 0 });
  const read = (e: GestureResponderEvent) => {
    const [a, b] = e.nativeEvent.touches;
    return { dist: Math.max(1, Math.hypot(a.pageX - b.pageX, a.pageY - b.pageY)), x: (a.pageX + b.pageX) / 2 };
  };
  const two = (e: GestureResponderEvent) => e.nativeEvent.touches.length === 2;
  const panHandlers: ViewProps =
    Platform.OS === 'web'
      ? {}
      : {
          onStartShouldSetResponderCapture: two,
          onMoveShouldSetResponderCapture: two,
          onResponderTerminationRequest: () => false,
          onResponderGrant: () => {
            native.current.from = 0;
            node.current?.measureInWindow((left) => {
              native.current.left = left;
            });
          },
          onResponderMove: (e) => {
            if (!two(e)) {
              native.current.from = 0;
              return;
            }
            const { dist, x } = read(e);
            const n = native.current;
            if (!n.from) {
              n.from = dist;
              handlers.start(x - n.left);
            } else handlers.move(dist / n.from, x - n.left);
          },
        };
  return { ref, panHandlers };
}
