import React from 'react';
import './styles.css';
import { App } from './App.jsx';

export const inject = ['slots'];

/**
 * Register the MCU Studio workbench as one session view.
 * Mirrors the slot registration used by the installed dsh-stm32 client:
 * ctx.effect(...) owns the disposer and ctx.slots.inject waits for the slot.
 */
export function apply(ctx) {
  ctx.effect(
    () =>
      ctx.slots.inject('conversation.view', () =>
        ctx.slots.register(
          {
            name: 'conversation.view',
            id: 'mcu-studio',
            order: 41,
            label: () => '烧录调试',
            inject: (sessionId) => ({ sessionId }),
          },
          App,
        ),
      ),
    'dsh-mcu-studio: burn & debug workbench',
  );
}
