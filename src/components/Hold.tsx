import React from 'react';

/** Obsah, který se při `active={false}` přestane překreslovat: zůstane přesně takový, jaký byl naposledy. */
export class Hold extends React.Component<{ active: boolean; children: React.ReactNode }> {
  shouldComponentUpdate(next: { active: boolean }) {
    return next.active;
  }
  render() {
    return this.props.children;
  }
}
