export class DomainError extends Error {
  constructor(message: string) {
    super(message);
    this.name = new.target.name;
  }
}

export class InvalidOrderError extends DomainError {}

export class SoldOutError extends DomainError {}
