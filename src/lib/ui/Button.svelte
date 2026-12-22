<script lang="ts">
  import type { Snippet } from 'svelte';
  import { buttonClasses, type ButtonSize, type ButtonVariant } from './styles';

  let {
    variant = 'primary',
    size = 'md',
    type = 'submit',
    name,
    value,
    disabled = false,
    ariaLabel,
    class: className = '',
    onclick,
    children
  }: {
    variant?: ButtonVariant;
    size?: ButtonSize;
    type?: 'submit' | 'button' | 'reset';
    name?: string;
    value?: string;
    disabled?: boolean;
    ariaLabel?: string;
    class?: string;
    onclick?: (event: MouseEvent) => void;
    children: Snippet;
  } = $props();
</script>

<button
  {type}
  {name}
  {value}
  {disabled}
  aria-label={ariaLabel}
  {onclick}
  class={`${buttonClasses(variant, size)} ${className}`.trim()}
>
  {@render children()}
</button>
