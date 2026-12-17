import type { Locator, Page } from '@playwright/test';

/** The chat page as a user sees it. It exposes actions and locators, and makes no assertions. */
export class ChatPage {
  readonly messageField: Locator;
  readonly sendButton: Locator;
  readonly conversation: Locator;
  readonly userMessages: Locator;
  readonly botMessages: Locator;
  /** Every user and bot message, in the order the conversation shows them. */
  readonly allMessages: Locator;
  readonly loadingMessage: Locator;
  readonly errorMessage: Locator;
  private readonly page: Page;

  constructor(page: Page) {
    this.page = page;
    this.messageField = page.getByLabel('Your message');
    this.sendButton = page.getByRole('button', { name: 'Send' });
    this.conversation = page.getByRole('log', { name: 'Conversation' });
    // The page uses test ids only to tell user messages from bot messages.
    this.userMessages = page.getByTestId('user-message');
    this.botMessages = page.getByTestId('bot-message');
    this.allMessages = page.getByTestId(/^(user|bot)-message$/);
    this.loadingMessage = page.getByRole('status');
    this.errorMessage = page.getByRole('alert');
  }

  async open(): Promise<void> {
    await this.page.goto('/');
  }

  async reload(): Promise<void> {
    await this.page.reload();
  }

  async send(text: string): Promise<void> {
    await this.messageField.fill(text);
    await this.sendButton.click();
  }

  async sendWithEnter(text: string): Promise<void> {
    await this.messageField.fill(text);
    await this.messageField.press('Enter');
  }
}
