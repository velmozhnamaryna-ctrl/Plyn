import { fireEvent, render, screen } from '@testing-library/react-native';
import { AccessibilityInfo } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { Button } from '../Button';
import { Chip } from '../Chip';
import { ConfirmDialog } from '../ConfirmDialog';
import { EmptyState } from '../EmptyState';
import { ErrorMessage } from '../ErrorMessage';
import { TextField } from '../TextField';

describe('Button', () => {
  it('calls onPress and exposes the button role', async () => {
    const onPress = jest.fn();
    await render(<Button label="Почати" onPress={onPress} />);
    await fireEvent.press(screen.getByRole('button', { name: 'Почати' }));
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it('does not fire while disabled or loading', async () => {
    const onPress = jest.fn();
    const { rerender } = await render(<Button label="Зберегти" onPress={onPress} disabled />);
    await fireEvent.press(screen.getByRole('button', { name: 'Зберегти' }));
    await rerender(<Button label="Зберегти" onPress={onPress} loading />);
    const button = screen.getByRole('button', { name: 'Зберегти' });
    await fireEvent.press(button);
    expect(onPress).not.toHaveBeenCalled();
    expect(button).toBeDisabled();
    expect(button).toBeBusy();
  });
});

describe('Chip', () => {
  it('reports its selected state', async () => {
    await render(<Chip label="Варіант" selected onPress={() => undefined} />);
    expect(screen.getByRole('button', { name: 'Варіант' })).toBeSelected();
  });
});

describe('TextField', () => {
  it('shows the error instead of the hint', async () => {
    const { rerender } = await render(<TextField label="Ім’я" hint="Підказка" value="" />);
    expect(screen.getByText('Підказка')).toBeOnTheScreen();
    await rerender(<TextField label="Ім’я" hint="Підказка" error="Заповніть це поле" value="" />);
    expect(screen.getByText('Заповніть це поле')).toBeOnTheScreen();
    expect(screen.queryByText('Підказка')).toBeNull();
  });

  it('passes typed text to onChangeText', async () => {
    const onChangeText = jest.fn();
    await render(<TextField label="Нотатка" value="" onChangeText={onChangeText} />);
    await fireEvent.changeText(screen.getByLabelText('Нотатка'), 'текст');
    expect(onChangeText).toHaveBeenCalledWith('текст');
  });
});

describe('EmptyState and ErrorMessage', () => {
  it('renders the empty state texts', async () => {
    await render(<EmptyState title="Порожньо" description="Опис" />);
    expect(screen.getByText('Порожньо')).toBeOnTheScreen();
    expect(screen.getByText('Опис')).toBeOnTheScreen();
  });

  it('renders the error, announces it and offers a retry action', async () => {
    const announce = jest.spyOn(AccessibilityInfo, 'announceForAccessibility');
    const onRetry = jest.fn();
    await render(<ErrorMessage title="Помилка" message="Щось пішло не так" retryLabel="Ще раз" onRetry={onRetry} />);
    expect(screen.getByText('Щось пішло не так')).toBeOnTheScreen();
    expect(announce).toHaveBeenCalledWith('Помилка. Щось пішло не так');
    await fireEvent.press(screen.getByRole('button', { name: 'Ще раз' }));
    expect(onRetry).toHaveBeenCalled();
  });
});

describe('ConfirmDialog', () => {
  async function renderDialog(props: Partial<Parameters<typeof ConfirmDialog>[0]> = {}) {
    const onConfirm = jest.fn();
    const onCancel = jest.fn();
    await render(
      <SafeAreaProvider
        initialMetrics={{ frame: { x: 0, y: 0, width: 390, height: 844 }, insets: { top: 47, left: 0, right: 0, bottom: 34 } }}
      >
        <ConfirmDialog
          visible
          title="Підтвердити?"
          message="Пояснення"
          confirmLabel="Так"
          onConfirm={onConfirm}
          onCancel={onCancel}
          {...props}
        />
      </SafeAreaProvider>,
    );
    return { onConfirm, onCancel };
  }

  it('confirms and cancels', async () => {
    const { onConfirm, onCancel } = await renderDialog();
    expect(screen.getByText('Підтвердити?')).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'Так' }));
    expect(onConfirm).toHaveBeenCalledTimes(1);
    const cancelButtons = screen.getAllByRole('button', { name: 'Скасувати' });
    await fireEvent.press(cancelButtons[cancelButtons.length - 1]!);
    expect(onCancel).toHaveBeenCalledTimes(1);
  });

  it('renders nothing when hidden', async () => {
    await renderDialog({ visible: false });
    expect(screen.queryByText('Підтвердити?')).toBeNull();
  });
});
