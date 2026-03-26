import * as React from "react";
import { cn } from "./utils";

type TabsValue = string;

type TabsContextValue = {
  value: TabsValue;
  setValue: (v: TabsValue) => void;
};

const TabsContext = React.createContext<TabsContextValue | null>(null);

export function Tabs({
  value,
  defaultValue,
  onValueChange,
  className,
  children,
}: {
  value?: TabsValue;
  defaultValue?: TabsValue;
  onValueChange?: (v: TabsValue) => void;
  className?: string;
  children: React.ReactNode;
}) {
  const [uncontrolledValue, setUncontrolledValue] = React.useState(
    defaultValue ?? "",
  );
  const currentValue = value ?? uncontrolledValue;

  const setValue = React.useCallback(
    (next: TabsValue) => {
      if (value === undefined) setUncontrolledValue(next);
      onValueChange?.(next);
    },
    [onValueChange, value],
  );

  return (
    <TabsContext.Provider value={{ value: currentValue, setValue }}>
      <div className={cn(className)}>{children}</div>
    </TabsContext.Provider>
  );
}

export function TabsList({
  className,
  ...props
}: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="tabs-list"
      className={cn(
        "flex items-center gap-2 rounded-xl bg-[rgba(15,15,20,0.6)] p-1 border border-red-600/20",
        className,
      )}
      {...props}
    />
  );
}

export function TabsTrigger({
  value,
  className,
  ...props
}: React.ComponentProps<"button"> & { value: TabsValue }) {
  const ctx = React.useContext(TabsContext);
  const active = ctx?.value === value;

  return (
    <button
      type="button"
      role="tab"
      aria-selected={active}
      data-state={active ? "active" : "inactive"}
      data-slot="tabs-trigger"
      className={cn(
        "px-4 py-2 rounded-lg text-sm font-medium transition-colors",
        active
          ? "bg-red-600/20 text-red-200 border border-red-600/30"
          : "bg-transparent text-gray-400 hover:text-white hover:bg-[rgba(15,15,20,0.8)]",
        className,
      )}
      onClick={() => ctx?.setValue(value)}
      {...props}
    />
  );
}

export function TabsContent({
  value,
  className,
  ...props
}: React.ComponentProps<"div"> & { value: TabsValue }) {
  const ctx = React.useContext(TabsContext);
  if (!ctx || ctx.value !== value) return null;

  return (
    <div data-slot="tabs-content" className={cn(className)} {...props} />
  );
}

