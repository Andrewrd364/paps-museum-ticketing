# Лабораторная работа №3. Принципы проектирования на уровне методов и классов

| Поле | Значение |
|---|---|
| **Учащийся** | Лисков Андрей Романович |
| **Группа** | 4-й курс, индивидуальный учебный план |
| **Вариант** | 40 — Музей: продажа билетов, экскурсии и события |
| **Репозиторий** | [paps-museum-ticketing](https://github.com/Andrewrd364/paps-museum-ticketing) |
| **Ссылка на работу №1** | [LAB_1_REPORT.md](../../Lab%20Work%20%E2%84%961/docs/LAB_1_REPORT.md) |
| **Ссылка на работу №2** | [LAB_2_REPORT.md](../../Lab%20Work%20%E2%84%962/docs/LAB_2_REPORT.md) |
| **Выбранный вариант использования** | UC-02 [FR-02] Оформление заказа билета с оплатой и выдачей QR |

**Тема:** Использование принципов проектирования на уровне методов и классов.

**Цель:** Получить опыт проектирования и реализации модулей с использованием принципов KISS, YAGNI, DRY, SOLID и других.

---

## Краткое описание выбранного варианта использования

Выбран UC-02 [FR-02] «Оформление заказа билета с оплатой и выдачей QR-билета» — наиболее насыщенный деловой логикой сценарий системы «Музей.Билеты». Он включает проверку и резервирование квоты сеанса, расчёт стоимости со скидкой, создание заказа, инициацию оплаты, обработку платёжного webhook, выпуск подписанного QR-билета и публикацию уведомления. В сценарии участвуют `OrderController`, `CreateOrderUseCase`, `ConfirmPaymentUseCase`, `AvailabilityService`, `PricingService`, `PaymentAdapter`, `TicketService`, `TicketingRepository` и `NotificationPublisher`. Альтернативные ветви: «квота недоступна» (409 SOLD_OUT) и «оплата отклонена» (PAYMENT_FAILED).

---

## Оглавление

1. [Диаграмма контейнеров](#1-диаграмма-контейнеров)
2. [Диаграмма компонентов](#2-диаграмма-компонентов)
3. [Диаграмма последовательностей](#3-диаграмма-последовательностей)
4. [Модель базы данных](#4-модель-базы-данных)
5. [Применение основных принципов разработки](#5-применение-основных-принципов-разработки)
6. [Дополнительные принципы разработки](#6-дополнительные-принципы-разработки)
7. [Сборка, тесты и запуск](#7-сборка-тесты-и-запуск)
8. [Чек-лист самопроверки](#8-чек-лист-самопроверки)

---

## 1. Диаграмма контейнеров

Ниже приведена диаграмма контейнеров из ЛР №2. Контейнер API выделен цветом: именно в нём реализован выбранный вариант использования. Остальные контейнеры показаны для понимания контекста и внешних взаимодействий.

![Диаграмма контейнеров](./c4/02-containers-lab3.png)

Исходник: [`c4/02-containers-lab3.puml`](./c4/02-containers-lab3.puml).

| Контейнер | Роль в выбранном сценарии |
|---|---|
| Visitor PWA | Инициирует `POST /orders`, получает `paymentUrl` и показывает билет после оплаты |
| API | Содержит контроллер, use case-сервисы, доменные сервисы, порты и адаптеры среза |
| PostgreSQL | Хранит заказы, билеты и данные о квотах |
| Redis | Используется для кэша каталога. Резервирование выполняется в PostgreSQL |
| Event Queue | Принимает событие `TicketIssued` для асинхронной отправки уведомлений |
| Платёжный провайдер | Инициирует оплату и присылает webhook со статусом |
| Worker | Обрабатывает события уведомлений; в кодовом срезе публикация события является границей |

Диаграммы описывают проектную архитектуру. В локальном срезе контроллер вызывается из Node.js без HTTP-сервера, хранилища и очередь заменены in-memory адаптерами, а провайдер оплаты — FakePaymentAdapter. Цена в демонстрации берётся из тестовых данных. В развёртываемой системе API получает цену из каталога по типу билета.

---

## 2. Диаграмма компонентов

Для детализации выбраны компоненты API, участвующие в UC-02. Диаграмма является подмножеством диаграммы компонентов из ЛР №2: `OrderApplicationService` детализирован на два компонента — `CreateOrderUseCase` и `ConfirmPaymentUseCase`, что соответствует коду. Все компоненты с реализованным кодом выделены цветом.

![Диаграмма компонентов](./c4/03-components-api-lab3.png)

Исходник: [`c4/03-components-api-lab3.puml`](./c4/03-components-api-lab3.puml).

| № | Компонент | Роль | Функциональное требование | Файл с кодом |
|---|---|---|---|---|
| [1] | `OrderController` | Controller / HTTP-адаптер | FR-02, FR-05 | [`src/api/order.controller.ts`](../src/api/order.controller.ts) |
| [2] | `CreateOrderUseCase` | Application Service | FR-02–FR-05 | [`src/application/create-order.use-case.ts`](../src/application/create-order.use-case.ts) |
| [3] | `ConfirmPaymentUseCase` | Application Service | FR-05, FR-06, FR-10 | [`src/application/confirm-payment.use-case.ts`](../src/application/confirm-payment.use-case.ts) |
| [4] | `AvailabilityService` | Domain Service | FR-03 | [`src/domain/availability.ts`](../src/domain/availability.ts) |
| [5] | `PricingService` | Domain Service | FR-04 | [`src/domain/pricing.ts`](../src/domain/pricing.ts) |
| [6] | `PaymentAdapter` | Integration Adapter | FR-05 | [`src/infrastructure/fake-payment.adapter.ts`](../src/infrastructure/fake-payment.adapter.ts) |
| [7] | `TicketService` | Domain Service | FR-06 | [`src/domain/ticket.ts`](../src/domain/ticket.ts) |
| [8] | `NotificationPublisher` | Event Publisher | FR-10 | [`src/infrastructure/in-memory-notification.publisher.ts`](../src/infrastructure/in-memory-notification.publisher.ts) |
| [9] | `TicketingRepository` | Repository | FR-02, FR-03, FR-06 | [`src/infrastructure/in-memory-order.repository.ts`](../src/infrastructure/in-memory-order.repository.ts), [`in-memory-ticket.repository.ts`](../src/infrastructure/in-memory-ticket.repository.ts), [`in-memory-quota.repository.ts`](../src/infrastructure/in-memory-quota.repository.ts) |

`PricingService` использует доменную абстракцию `DiscountPolicy`; `TicketService` реализован классом `QrTicketIssuer`; `TicketingRepository` объединяет порты `OrderRepository`, `TicketRepository` и `QuotaRepository`, чтобы не перегружать диаграмму.

---

## 3. Диаграмма последовательностей

Диаграмма показывает проектный жизненный цикл UC-02: синхронное оформление заказа и асинхронное подтверждение оплаты через webhook. Использованы реальные компоненты C4 из п. 2; для каждого вызова указаны метод и параметры. Альтернативные ветви выделены через `alt`.

![Диаграмма последовательности](./sequence/sequence.png)

Исходник: [`sequence/sequence.puml`](./sequence/sequence.puml).

**Пояснения к сценарию:**

1. Посетитель через `Visitor PWA` отправляет `POST /orders` с `sessionId`, составом заказа и кодом скидки.
2. `OrderController` вызывает `CreateOrderUseCase.execute(CreateOrderCommand)`.
3. `CreateOrderUseCase` рассчитывает стоимость через `PricingService.calculate(items, discountPolicy)` и получает `PriceBreakdown`.
4. `AvailabilityService.reserve(sessionId, totalQuantity)` через порт `QuotaRepository.reserve` проверяет и резервирует квоту. На проектной диаграмме это условный `UPDATE` записи `SESSION` в PostgreSQL.
5. После резервирования `PaymentAdapter.initiate(order, returnUrl)` создаёт платёж. Затем use case сохраняет заказ со статусом `PENDING_PAYMENT` и `paymentId` и возвращает `201 Created` с `paymentUrl`.
6. Если квота недоступна, `AvailabilityService` выбрасывает `SoldOutError`, контроллер возвращает `409 SOLD_OUT`, заказ не создаётся.
7. Платёжный провайдер присылает `POST /payments/webhook`; `OrderController` вызывает `ConfirmPaymentUseCase.execute(ConfirmPaymentCommand)`.
8. `ConfirmPaymentUseCase` находит заказ по `paymentId`. При статусе `DECLINED` он освобождает квоту, переводит заказ в `PAYMENT_FAILED` и возвращает `200 OK`.
9. При статусе `PAID` он выпускает билеты через `TicketService.issue(order, item)`, сохраняет билеты и заказ в статусе `PAID`, публикует `TicketIssued` в Event Queue и возвращает `200 OK`.
10. Последовательный повтор `PAID` возвращает существующие билеты. Одновременные webhook с одним `paymentId` в одном процессе используют результат первой обработки. Для развёртывания с несколькими процессами потребуется обеспечивать однократный переход в хранилище.

| Ситуация | Ветвь | Результат |
|---|---|---|
| Квота исчерпана | `alt Квота недоступна` | `409 SOLD_OUT`, заказ не создан |
| Провайдер недоступен при создании платежа | `alt Не удалось создать платёж` | `500 INTERNAL_ERROR`, квота освобождена, заказ не сохранён |
| Оплата отклонена | `alt Ожидающий заказ, оплата отклонена` | `200 OK`, заказ `PAYMENT_FAILED`, квота освобождена |
| Оплата успешна | `alt Ожидающий заказ, оплата успешна` | `200 OK`, билеты выпущены, уведомление опубликовано |
| Повторный `PAID` webhook | guard по статусу заказа | `200 OK`, повторной выдачи нет |

---

## 4. Модель базы данных

ERD спроектирована для хранения заказов, билетов, квот, платежей и уведомлений. На диаграмме 10 сущностей; указаны типы атрибутов, маркеры `PK`/`FK`/`UK`, обязательность (`NOT NULL`/`NULL`) и кратности в нотации Crow's Foot.

![ERD](./db/erd.png)

Исходник: [`db/erd.mmd`](./db/erd.mmd).


**Пояснения:**

- `VISITOR` связан с `ORDER` как один-ко-многим: один посетитель может оформить несколько заказов.
- `EVENT` содержит несколько `SESSION`; `SESSION` задаёт квоту (`capacity`, `reserved`) и предлагает несколько `TICKET_TYPE`.
- `ORDER` содержит одну или несколько позиций `ORDER_ITEM`; каждая позиция ссылается на тип билета и, опционально, на скидку.
- `PAYMENT` хранит попытки оплаты и `providerPaymentId`, по которому webhook находит заказ; `ORDER.paymentId` — денормализованная ссылка на текущий платёж.
- `TICKET` выпускается на заказ, сеанс и тип билета; `qrPayload` уникален, `signature` хранит HMAC-подпись.
- `NOTIFICATION` фиксирует уведомления по заказу и их статус; отправка выполняется worker-ом.

---

## 5. Применение основных принципов разработки

### 5.1 KISS — «делай проще»

**Где:** [`src/domain/money.ts`](../src/domain/money.ts).

```typescript
static of(amount: number, currency = "RUB"): Money {
  if (!Number.isFinite(amount) || amount < 0) {
    throw new InvalidOrderError("Amount must be a non-negative finite number");
  }
  return new Money(Math.round(amount * 100) / 100, currency);
}
```

**Что даёт:** денежные расчёты и округление сосредоточены в одном простом value object; не нужны внешние библиотеки и сложные абстракции.

### 5.2 YAGNI — «не понадобится — не делай»

**Где:** [`src/composition.ts`](../src/composition.ts) и сознательно не реализованные функции.

```typescript
const quotas = new InMemoryQuotaRepository(new Map([["session-1", 3], ["session-2", 0]]));
const payments = new FakePaymentAdapter();
const ticketIssuer = new QrTicketIssuer(ids, clock, new HmacQrSigner("dev-secret"));
```

**Что даёт:** в срезе нет CQRS, event sourcing, выбора места на схеме зала, динамического ценообразования и нативных приложений — они не нужны для выбранного use case. In-memory и fake-адаптеры позволяют проверить сценарий без реальной инфраструктуры; позже они заменяются реализациями тех же портов.

### 5.3 DRY — «не повторяйся»

**Где:** [`src/domain/money.ts`](../src/domain/money.ts) и [`src/domain/order.ts`](../src/domain/order.ts).

```typescript
assertSameCurrency(other: Money): void {
  if (this.currency !== other.currency) {
    throw new InvalidOrderError(`Currency mismatch: ${this.currency} and ${other.currency}`);
  }
}

get totalQuantity(): number {
  return this.items.reduce((sum, item) => sum + item.quantity, 0);
}
```

**Что даёт:** проверка валюты и подсчёт количества билетов не дублируются в сервисах; оба use case используют единые правила.

### 5.4 SRP — принцип единственной ответственности

**Где:** [`src/api/order.controller.ts`](../src/api/order.controller.ts), [`src/application/create-order.use-case.ts`](../src/application/create-order.use-case.ts), [`src/domain/pricing.ts`](../src/domain/pricing.ts), [`src/domain/availability.ts`](../src/domain/availability.ts).

```typescript
export class PricingService {
  calculate(lines: readonly PricingLine[], discount: DiscountPolicy): PriceBreakdown {
```

**Что даёт:** контроллер только преобразует HTTP-запрос и ошибки, use case оркестрирует сценарий, `PricingService` считает цену, `AvailabilityService` работает с квотой. У каждого класса одна причина для изменения.

### 5.5 OCP — принцип открытости/закрытости

**Где:** [`src/domain/discount.ts`](../src/domain/discount.ts).

```typescript
export interface DiscountPolicy {
  readonly code: string;
  discountFor(subtotal: Money): Money;
}

export class FixedAmountDiscount implements DiscountPolicy {
  constructor(readonly code: string, private readonly amount: Money) {}

  discountFor(subtotal: Money): Money {
    this.amount.assertSameCurrency(subtotal);
    return this.amount.amount > subtotal.amount ? subtotal : this.amount;
  }
}
```

**Что даёт:** новый тип скидки добавляется новой реализацией `DiscountPolicy` без изменения `PricingService`. `DiscountCatalog` остаётся точкой регистрации кода скидки, но алгоритм расчёта закрыт для модификации.

### 5.6 LSP — принцип подстановки Барбары Лисков

**Где:** [`src/domain/discount.ts`](../src/domain/discount.ts), тест [`src/tests/domain.test.ts`](../src/tests/domain.test.ts).

```typescript
const policies = [
  new NoDiscount(),
  new PercentDiscount("STUDENT", 20),
  new FixedAmountDiscount("PROMO300", Money.of(300)),
];

const totals = policies.map((policy) => pricing.calculate(lines, policy).total.amount);
assert.deepEqual(totals, [2000, 1600, 1700]);
```

**Что даёт:** все реализации `DiscountPolicy` подставляются в `PricingService` без нарушения контракта: скидка не превышает стоимость, валюта совпадает, итог не отрицательный.

### 5.7 ISP — принцип разделения интерфейсов

**Где:** [`src/domain/ports.ts`](../src/domain/ports.ts).

```typescript
export interface QrSigner {
  sign(payload: string): string;
}

export interface NotificationPublisher {
  publish(event: NotificationEvent): Promise<void>;
}

export interface PaymentProcessor {
  initiate(order: Order, returnUrl: string): Promise<PaymentIntent>;
}
```

**Что даёт:** интерфейсы узкие и ролевые; `HmacQrSigner`, `InMemoryNotificationPublisher` и `FakePaymentAdapter` реализуют только нужные методы и не зависят от лишних операций.

### 5.8 DIP — принцип инверсии зависимостей

**Где:** [`src/application/create-order.use-case.ts`](../src/application/create-order.use-case.ts) и [`src/composition.ts`](../src/composition.ts).

```typescript
constructor(
  private readonly availability: AvailabilityService,
  private readonly pricing: PricingService,
  private readonly orders: OrderRepository,
  private readonly payments: PaymentProcessor,
  private readonly ids: IdGenerator,
  private readonly clock: Clock,
) {}
```

```typescript
const payments = new FakePaymentAdapter();
const createOrder = new CreateOrderUseCase(availability, pricing, orders, payments, ids, clock);
```

**Что даёт:** use case зависит от абстракций `OrderRepository`, `PaymentProcessor`, `IdGenerator`, `Clock`; конкретные реализации выбираются в composition root. Замена fake-адаптера на реальный платёжный адаптер не затрагивает бизнес-логику.

### Сводная таблица принципов

| Принцип | Где | Что даёт |
|---|---|---|
| KISS | `src/domain/money.ts` | Простые денежные расчёты и округление без лишних абстракций |
| YAGNI | `src/composition.ts` | В срезе только нужные функции; нет CQRS, event sourcing и нативных приложений |
| DRY | `src/domain/money.ts`, `src/domain/order.ts` | Единые проверка валюты и подсчёт количества билетов |
| SRP | `src/api/order.controller.ts`, `src/application/*`, `src/domain/pricing.ts` | У контроллера, use case, расчёта цены и квоты разные зоны ответственности |
| OCP | `src/domain/discount.ts` | Новые скидки добавляются реализацией `DiscountPolicy` без изменения `PricingService` |
| LSP | `src/domain/discount.ts`, `src/tests/domain.test.ts` | Все политики скидок взаимозаменяемы и соблюдают контракт |
| ISP | `src/domain/ports.ts` | Узкие ролевые интерфейсы без лишних методов |
| DIP | `src/application/create-order.use-case.ts`, `src/composition.ts` | Use case зависит от портов, реализации выбираются в composition root |

---

## 6. Дополнительные принципы разработки

### 6.1 BDUF — масштабное проектирование прежде всего

**Что это:** Big Design Up Front — попытка полностью спроектировать систему до начала реализации.

**Применимость в проекте:** у музея ограниченный бюджет и небольшая ИТ-команда, а требования к интеграциям и пиковым нагрузкам могут уточняться. Полное проектирование всех модулей и интеграций заранее увеличило бы срок и риск ошибок.

**Заключение:** отклоняем. Используем лёгкий C4-контекст и контейнеры как ориентир, а детализацию и код выполняем итеративно по выбранному use case.

### 6.2 SoC — разделение ответственности

**Что это:** Separation of Concerns — разделение программы на части с разными зонами ответственности.

**Применимость в проекте:** код разделён на слои `api`, `application`, `domain`, `infrastructure`; контроллер не содержит бизнес-правил, use case не знает о PostgreSQL, доменные сервисы не зависят от HTTP.

**Заключение:** применяем. Разделение видно по структуре `src` и по направлению зависимостей: инфраструктура зависит от портов, а не наоборот.

### 6.3 MVP — минимально жизнеспособный продукт

**Что это:** минимальная версия продукта, которая уже решает ключевую задачу пользователя.

**Применимость в проекте:** срез реализует минимально ценный поток — оформление заказа, оплату, выпуск QR-билета и уведомление. Выбор места, нативные приложения и динамические цены не входят в MVP.

**Заключение:** применяем. MVP позволяет быстро проверить сценарий и затем наращивать функции без переделки архитектуры.

### 6.4 PoC — доказательство концепции

**Что это:** Proof of Concept — быстрая проверка технической идеи до полноценной реализации.

**Применимость в проекте:** in-memory репозитории, `FakePaymentAdapter` и `HmacQrSigner` доказывают, что сценарий и архитектурные границы работают, без подключения реального платёжного провайдера, PostgreSQL и турникетов.

**Заключение:** применяем для лабораторной работы. В production адаптеры заменяются реальными реализациями тех же портов.

---

## 7. Сборка, тесты и запуск

Проект находится в `Lab Work №3`, исходный код — в `src`, отчёты и диаграммы — в `docs`.

```text
Lab Work №3/
├── package.json
├── package-lock.json
├── tsconfig.json
├── docs/
│   ├── LAB_3_REPORT.md
│   ├── c4/
│   ├── sequence/
│   └── db/
└── src/
    ├── api/
    ├── application/
    ├── domain/
    ├── infrastructure/
    ├── tests/
    ├── composition.ts
    └── demo.ts
```

Команды проверки:

```text
cd "Lab Work №3"
npm ci
npm test
npm start
```

Результат тестирования: **13 тестов пройдено, 0 ошибок**. Проверены успешная покупка, отсутствие мест, отклонение оплаты, идемпотентность повторного webhook, неизвестный код скидки, неположительное количество, параллельный повтор подтверждения и сбой создания платежа.

Фрагмент вывода `npm start`:

```text
create order: {
  status: 201,
  body: {
    orderId: '...',
    paymentId: 'pay_..._1',
    total: Money { amount: 1600, currency: 'RUB' }
  }
}
payment webhook: {
  status: 200,
  body: { orderId: '...', status: 'PAID', ticketIds: ['...', '...'] }
}
declined webhook: {
  status: 200,
  body: { orderId: '...', status: 'PAYMENT_FAILED', ticketIds: [] }
}
reserved after decline: 2
sold out: {
  status: 409,
  body: { error: 'SOLD_OUT', message: 'Not enough seats for this session' }
}
```

---

## 8. Чек-лист самопроверки

- [x] Диаграммы C4 из ЛР №2 присутствуют, контейнер API и компоненты с кодом выделены.
- [x] Диаграмма последовательности использует реальные компоненты C4, методы с параметрами и ветви `alt`.
- [x] ERD содержит не менее пяти сущностей; указаны типы, `PK`/`FK`/`UK`, `NOT NULL`/`NULL` и кратности Crow's Foot.
- [x] Код реализует сквозной срез UC-02 через слои `api → application → domain → infrastructure`.
- [x] Таблица принципов KISS, YAGNI, DRY, SRP, OCP, LSP, ISP, DIP заполнена: где применён, фрагмент, что даёт.
- [x] По BDUF, SoC, MVP и PoC приведены разбор и заключение применительно к проекту.
- [x] Проект собирается командой `npm run build`, тесты проходят командой `npm test`, демо запускается командой `npm start`.
- [x] Исходники диаграмм `.puml` и `.mmd` находятся в репозитории.
- [x] Нет вызовов без получателя и «базы данных» как отвлечённого слоя: в последовательности используются `PostgreSQL` и реальные компоненты.
- [x] Для сценария показаны успешная ветвь, отсутствие квоты, отклонение оплаты и повторный webhook.
