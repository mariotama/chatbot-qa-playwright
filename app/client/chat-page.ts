function find<T extends HTMLElement>(id: string, type: new () => T): T {
  const element = document.getElementById(id);
  if (!(element instanceof type)) {
    throw new Error(`The page is missing #${id}`);
  }
  return element;
}

const form = find('chat-form', HTMLFormElement);
const input = find('message', HTMLInputElement);
const conversation = find('conversation', HTMLDivElement);
const loading = find('loading', HTMLParagraphElement);
const errorBox = find('error', HTMLParagraphElement);
const foundButton = form.querySelector('button');
if (foundButton === null) {
  throw new Error('The page is missing the Send button');
}
const sendButton: HTMLButtonElement = foundButton;

const NETWORK_ERROR = 'The chat could not be reached. Check that the server is running and try again.';
const UNKNOWN_ERROR = 'Something went wrong. Please try again.';

let waiting = false;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function readReply(body: unknown): string | undefined {
  const reply = isRecord(body) ? body['reply'] : undefined;
  return typeof reply === 'string' ? reply : undefined;
}

function readErrorMessage(body: unknown): string | undefined {
  const error = isRecord(body) ? body['error'] : undefined;
  const message = isRecord(error) ? error['message'] : undefined;
  return typeof message === 'string' ? message : undefined;
}

function updateSendButton(): void {
  sendButton.disabled = waiting || input.value.trim() === '';
}

function addMessage(author: 'user' | 'bot', text: string): void {
  const message = document.createElement('p');
  message.className = `message ${author}`;
  message.dataset['testid'] = `${author}-message`;
  // textContent, never innerHTML: answers may contain markup that must be shown, not run.
  message.textContent = text;
  conversation.append(message);
  conversation.scrollTop = conversation.scrollHeight;
}

function showError(text: string): void {
  errorBox.textContent = text;
  errorBox.hidden = false;
}

function clearError(): void {
  errorBox.textContent = '';
  errorBox.hidden = true;
}

function setWaiting(value: boolean): void {
  waiting = value;
  loading.hidden = !value;
  input.readOnly = value;
  updateSendButton();
}

async function send(message: string): Promise<void> {
  clearError();
  addMessage('user', message);
  setWaiting(true);
  try {
    const response = await fetch('/api/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ message }),
    });
    const body: unknown = await response.json().catch(() => undefined);
    const reply = response.ok ? readReply(body) : undefined;
    if (reply === undefined) {
      showError(readErrorMessage(body) ?? UNKNOWN_ERROR);
      return;
    }
    addMessage('bot', reply);
    input.value = '';
  } catch {
    showError(NETWORK_ERROR);
  } finally {
    setWaiting(false);
    input.focus();
  }
}

input.addEventListener('input', updateSendButton);

form.addEventListener('submit', (event) => {
  event.preventDefault();
  const message = input.value.trim();
  if (waiting || message === '') {
    return;
  }
  void send(message);
});
