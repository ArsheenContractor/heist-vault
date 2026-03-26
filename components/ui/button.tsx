import * as React from "react";
import { cn } from "./utils";

type ButtonVariant =
  | "default"
  | "destructive"
  | "outline"
  | "secondary"
  | "ghost"
  | "link";
type ButtonSize = "default" | "sm" | "lg" | "icon";

export function buttonVariants({
  variant = "default",
  size = "default",
}: {
  variant?: ButtonVariant;
  size?: ButtonSize;
} = {}) {
  const variantClassName: Record<ButtonVariant, string> = {
    default:
      "bg-primary text-primary-foreground hover:bg-primary/90 focus-visible:ring-ring/50",
    destructive:
      "bg-destructive text-white hover:bg-destructive/90 focus-visible:ring-destructive/20",
    outline:
      "border border-input bg-background hover:bg-accent hover:text-accent-foreground",
    secondary:
      "bg-secondary text-secondary-foreground hover:bg-secondary/80",
    ghost: "hover:bg-accent hover:text-accent-foreground",
    link: "text-primary underline-offset-4 hover:underline",
  };

  const sizeClassName: Record<ButtonSize, string> = {
    default: "h-9 px-4 py-2",
    sm: "h-8 rounded-md px-3",
    lg: "h-10 rounded-md px-6",
    icon: "h-9 w-9",
  };

  return cn(
    "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-md text-sm font-medium transition-all disabled:pointer-events-none disabled:opacity-50 outline-none focus-visible:ring-[3px]",
    "focus-visible:ring-ring/50",
    variantClassName[variant],
    sizeClassName[size],
  );
}

export function Button({
  className,
  variant,
  size,
  asChild = false,
  ...props
}: React.ComponentProps<"button"> & {
  variant?: ButtonVariant;
  size?: ButtonSize;
  asChild?: boolean;
}) {
  if (asChild && React.isValidElement(props.children)) {
    const child = React.Children.only(props.children) as React.ReactElement<
      { className?: string } & Record<string, unknown>
    >;
    const childProps = child.props as Record<string, unknown>;
    const childClassName =
      typeof childProps.className === "string" ? childProps.className : undefined;
    return React.cloneElement(child, {
      ...childProps,
      className: cn(buttonVariants({ variant, size }), childClassName, className),
    });
  }

  return (
    <button
      type={props.type ?? "button"}
      data-slot="button"
      className={cn(buttonVariants({ variant, size }), className)}
      {...props}
    />
  );
}

