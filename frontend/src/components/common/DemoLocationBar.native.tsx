/**
 * Demo location presets are a web-demo aid. Native uses device GPS.
 */

import React from 'react';

import type { DemoLocationRole } from '../../services/demoLocation';

export interface DemoLocationBarProps {
  role: DemoLocationRole;
  accentColor: string;
  onChange?: () => void;
}

export function DemoLocationBar(_props: DemoLocationBarProps): React.JSX.Element | null {
  return null;
}
