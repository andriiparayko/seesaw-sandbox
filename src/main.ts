import './style.css';
import { Game } from './game/Game';

const root = document.querySelector<HTMLElement>('#app');
if (!root) {
  throw new Error('Missing #app root element');
}

const status = document.createElement('p');
status.className = 'status';
status.textContent = 'Loading…';
root.append(status);

Game.create(root).then(
  () => {
    status.remove();
  },
  (error: unknown) => {
    console.error('Failed to start the game', error);
    status.textContent = 'Something went wrong. Please reload the page.';
  },
);
