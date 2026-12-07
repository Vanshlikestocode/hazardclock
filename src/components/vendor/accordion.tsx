"use client"

import * as React from "react"
import * as AccordionPrimitive from "@radix-ui/react-accordion"

const cn = (...c: unknown[]) => c.filter(Boolean).join(" ");

function Accordion({
  ...props
}: React.ComponentProps<typeof AccordionPrimitive.Root>) {
  return <AccordionPrimitive.Root data-slot="accordion" {...props} />
}

function AccordionItem({
  className,
  ...props
}: React.ComponentProps<typeof AccordionPrimitive.Item>) {
  return (
    <AccordionPrimitive.Item
      data-slot="accordion-item"
      className={cn("border-b border-line", className)}
      {...props}
    />
  )
}

function AccordionTrigger({
  className,
  children,
  ...props
}: React.ComponentProps<typeof AccordionPrimitive.Trigger>) {
  return (
    <AccordionPrimitive.Header className="flex">
      <AccordionPrimitive.Trigger
        data-slot="accordion-trigger"
        className={cn(
          "group flex flex-1 items-center justify-between gap-4 py-5 text-left font-sign text-[clamp(1.3rem,2vw,1.75rem)] leading-tight transition-[padding] duration-200 hover:pl-3",
          className
        )}
        {...props}
      >
        {children}
        <span aria-hidden className="text-2xl leading-none transition-transform duration-200 group-data-[state=open]:rotate-45">+</span>
      </AccordionPrimitive.Trigger>
    </AccordionPrimitive.Header>
  )
}

function AccordionContent({
  className,
  children,
  ...props
}: React.ComponentProps<typeof AccordionPrimitive.Content>) {
  return (
    <AccordionPrimitive.Content
      data-slot="accordion-content"
      className="overflow-hidden data-[state=open]:animate-[unfolds_.3s_both]"
      {...props}
    >
      <div className={cn("max-w-[65ch] pb-6 text-lg text-muted", className)}>{children}</div>
    </AccordionPrimitive.Content>
  )
}

export { Accordion, AccordionItem, AccordionTrigger, AccordionContent }
