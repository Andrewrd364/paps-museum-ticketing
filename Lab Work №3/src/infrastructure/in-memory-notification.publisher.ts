import type { NotificationEvent, NotificationPublisher } from "../domain/ports";

export class InMemoryNotificationPublisher implements NotificationPublisher {
  readonly events: NotificationEvent[] = [];

  async publish(event: NotificationEvent): Promise<void> {
    this.events.push(event);
  }
}
