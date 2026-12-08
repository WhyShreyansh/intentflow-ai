import { EventEmitter } from 'events';

export interface ExecutionEvent {
  executionId: string;
  type: 'execution_started' | 'step_started' | 'step_completed' | 'step_failed' | 'awaiting_approval' | 'execution_completed' | 'execution_failed' | 'execution_cancelled';
  stepOrder?: number;
  action?: string;
  status: string;
  progress: number;
  message?: string;
  timestamp: string;
}

class ExecutionEventBus extends EventEmitter {
  emitUpdate(event: ExecutionEvent) {
    this.emit(`execution:${event.executionId}`, event);
    this.emit('execution:all', event);
  }
}

export const executionEvents = new ExecutionEventBus();
executionEvents.setMaxListeners(100);
