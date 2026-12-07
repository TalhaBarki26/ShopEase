import { Order } from '../../domain/models';

/** Small abstraction – the order service only knows "something that notifies". */
export interface INotifier {
  notify(order: Order): void;
}

/** Keeps the last messages in memory so they can be shown on the admin page. */
export class EmailNotifier implements INotifier {
  readonly sent: string[] = [];
  notify(order: Order): void {
    const msg = `[EMAIL to ${order.email}] Order #${order.id} confirmed – total Rs. ${order.total}`;
    this.sent.unshift(msg);
    this.sent.splice(20);
    console.log(msg);
  }
}

export class SmsNotifier implements INotifier {
  readonly sent: string[] = [];
  notify(order: Order): void {
    const msg = `[SMS to ${order.phone}] ShopEase order #${order.id}: Rs. ${order.total}`;
    this.sent.unshift(msg);
    this.sent.splice(20);
  }
}

/** Sends the same notification through several channels. */
export class MultiChannelNotifier implements INotifier {
  constructor(private readonly channels: INotifier[]) {}
  notify(order: Order): void {
    this.channels.forEach((c) => c.notify(order));
  }
}
