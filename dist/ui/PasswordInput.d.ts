import { type InputHTMLAttributes } from 'react';
export interface PasswordInputProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'type'> {
    showLabel?: string;
    hideLabel?: string;
    wrapperClassName?: string;
    toggleClassName?: string;
}
export declare function PasswordInput({ showLabel, hideLabel, wrapperClassName, toggleClassName, disabled, className, ...inputProps }: PasswordInputProps): import("react").JSX.Element;
//# sourceMappingURL=PasswordInput.d.ts.map