import React from 'react';
import { Platform, View, type ViewProps } from 'react-native';
import { Glide } from '../lib/glide';
import { MOVE_X, MOVE_Y, paint } from './GlideView';

interface Props extends ViewProps {
  /** kterým směrem jsou řádky za sebou */
  axis?: 'x' | 'y';
  /** odkud nový prvek přijede a kam smazaný odjede (px); bez toho se jen prolne na místě */
  slide?: number;
}

type Box = { x: number; y: number; w: number; h: number };
type Snapshot = { width: number; boxes: Map<HTMLElement, Box> } | null;

/** víc změn najednou je nový obsah (načtení, jiný filtr), ne úprava seznamu */
const MOST = 3;
const MOVE = { response: 0.32 };
const FADE_IN = { response: 0.26, fade: true };
const FADE_OUT = { response: 0.2, fade: true };

/**
 * `View`, ve kterém se přidaný řádek plynule objeví, smazaný zmizí a ostatní se dosunou.
 * Rozložení se změní hned, posun jen dojede na nové místo (transform), takže nic nezdržuje a jde dál klepat.
 * Funguje na webu; v nativní aplikaci se řádky přeskládají rovnou.
 */
export class AnimatedRows extends React.Component<Props> {
  private root: HTMLElement | null = null;
  private moves = new WeakMap<HTMLElement, { glide: Glide; unbind: () => void }>();
  private ghosts = new Set<HTMLElement>();

  private setRoot = (node: unknown) => {
    this.root = Platform.OS === 'web' ? (node as HTMLElement | null) : null;
  };

  private rows() {
    return (Array.from(this.root?.children ?? []) as HTMLElement[]).filter((el) => !this.ghosts.has(el));
  }

  getSnapshotBeforeUpdate(): Snapshot {
    // schovaná záložka nemá rozměry, není co animovat
    if (!this.root?.offsetWidth) return null;
    const boxes = new Map<HTMLElement, Box>();
    for (const el of this.rows()) boxes.set(el, { x: el.offsetLeft, y: el.offsetTop, w: el.offsetWidth, h: el.offsetHeight });
    return { width: this.root.offsetWidth, boxes };
  }

  componentDidUpdate(_props: Props, _state: unknown, before: Snapshot) {
    const root = this.root;
    if (!before || !root || (this.props.axis !== 'x' && root.offsetWidth !== before.width)) return;
    const rows = this.rows();
    const added = rows.filter((el) => !before.boxes.has(el));
    const removed = [...before.boxes.keys()].filter((el) => el.parentNode !== root);
    if (added.length + removed.length > MOST) return;
    const { axis = 'y', slide = 0 } = this.props;
    for (const el of rows) {
      const was = before.boxes.get(el);
      if (!was) this.appear(el, slide);
      else this.shift(el, axis === 'x' ? was.x - el.offsetLeft : was.y - el.offsetTop);
    }
    for (const el of removed) this.vanish(root, el, before.boxes.get(el)!, slide);
  }

  private track() {
    return this.props.axis === 'x' ? MOVE_X : MOVE_Y;
  }

  private move(el: HTMLElement, from: number, to: number) {
    const track = this.track();
    // řádek, který se ještě hýbe, pokračuje z místa, kde právě je
    const running = this.moves.get(el);
    const glide = running?.glide ?? new Glide(0);
    glide.set(from + glide.value);
    running?.unbind();
    const unbind = glide.bind(el, (x) => paint(track, x));
    this.moves.set(el, { glide, unbind });
    glide.to(to, {
      ...MOVE,
      onEnd: () => {
        unbind();
        if (to === 0) el.style.transform = '';
      },
    });
  }

  private fade(el: HTMLElement, from: number, to: number, onEnd: () => void) {
    const glide = new Glide(from, 0.005);
    const unbind = glide.bind(el, (x) => ({ opacity: x }));
    glide.to(to, {
      ...(to ? FADE_IN : FADE_OUT),
      onEnd: () => {
        unbind();
        onEnd();
      },
    });
  }

  private shift(el: HTMLElement, by: number) {
    if (Math.abs(by) >= 1) this.move(el, by, 0);
  }

  private appear(el: HTMLElement, slide: number) {
    this.fade(el, 0, 1, () => {
      el.style.opacity = '';
    });
    if (slide) this.move(el, slide, 0);
  }

  /** React už řádek odebral; než zmizí, zůstane ležet na svém původním místě pod ostatními. */
  private vanish(root: HTMLElement, el: HTMLElement, box: Box, slide: number) {
    Object.assign(el.style, {
      position: 'absolute',
      left: `${box.x}px`,
      top: `${box.y}px`,
      width: `${box.w}px`,
      height: `${box.h}px`,
      margin: '0',
      zIndex: '-1',
      pointerEvents: 'none',
    });
    el.setAttribute('aria-hidden', 'true');
    el.inert = true;
    this.ghosts.add(el);
    root.appendChild(el);
    if (slide) this.move(el, 0, slide);
    this.fade(el, 1, 0, () => {
      this.ghosts.delete(el);
      el.remove();
    });
  }

  render() {
    const { axis: _axis, slide: _slide, ...view } = this.props;
    return <View ref={this.setRoot} {...view} />;
  }
}
