// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { SatchelStrip } from '../src/ui/SatchelStrip';
import { SOMA_SPECIMEN } from '../src/content/somaFieldwork';

afterEach(cleanup);

describe('the satchel strip', () => {
  it('opens equipment with an empty satchel and keeps hiding separate', () => {
    const onOpen = vi.fn();
    const onHide = vi.fn();
    render(<SatchelStrip satchel={{}} onOpen={onOpen} onHide={onHide} />);
    const open = screen.getByRole('button', { name: /open equipment/i });
    expect(open.textContent).toBe('Equipment');
    fireEvent.click(open);
    expect(onOpen).toHaveBeenCalledTimes(1);
    expect(onHide).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: /put the satchel away/i }));
    expect(onHide).toHaveBeenCalledTimes(1);
    expect(onOpen).toHaveBeenCalledTimes(1);
  });

  it('identifies the protected specimen until the ritual uses it, without stock prompts', () => {
    const controls = { onOpen: vi.fn(), onHide: vi.fn() };
    const { rerender, container } = render(<SatchelStrip {...controls} satchel={{ material_flint: 8 }} />);
    expect(container.textContent).toBe('Equipment×');
    rerender(<SatchelStrip {...controls} satchel={{ [SOMA_SPECIMEN]: 1 }} />);
    expect(screen.getByRole('button', { name: /open equipment/i }).textContent).toBe('Soma specimen');
    rerender(<SatchelStrip {...controls} satchel={{}} />);
    expect(container.textContent).toBe('Equipment×');
  });
});
