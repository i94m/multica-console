import { useEffect, useState } from "react"
import { Toaster as Sonner, type ToasterProps } from "sonner"
import {
  CircleCheck,
  Info,
  TriangleAlert,
  CircleX,
  LoaderCircle,
} from "lucide-react"

// 小尺寸图标的曲线边缘按几何精度抗锯齿渲染，避免锯齿感
const iconCls = "size-5 [shape-rendering:geometricPrecision]"

function resolveTheme(): "light" | "dark" {
  const attr = document.documentElement.dataset.theme
  if (attr === "light" || attr === "dark") return attr
  return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light"
}

function useResolvedTheme() {
  const [resolvedMode, setResolvedMode] = useState<"light" | "dark">(resolveTheme)

  useEffect(() => {
    const media = window.matchMedia("(prefers-color-scheme: dark)")
    const update = () => setResolvedMode(resolveTheme())
    const observer = new MutationObserver(update)
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["data-theme"],
    })
    media.addEventListener("change", update)
    update()
    return () => {
      observer.disconnect()
      media.removeEventListener("change", update)
    }
  }, [])

  return resolvedMode
}

const Toaster = ({ ...props }: ToasterProps) => {
  // sonner 只认 light|dark，auto 模式取解析后的实际生效模式
  const resolvedMode = useResolvedTheme()

  return (
    <Sonner
      theme={resolvedMode}
      className="toaster group"
      icons={{
        success: <CircleCheck className={`${iconCls} text-positive`} />,
        info: <Info className={`${iconCls} text-sky`} />,
        warning: <TriangleAlert className={`${iconCls} text-warning`} />,
        error: <CircleX className={`${iconCls} text-danger`} />,
        loading: <LoaderCircle className={`${iconCls} animate-spin text-ink-muted`} />,
      }}
      position="top-center"
      style={
        {
          "--normal-bg": "var(--popover)",
          "--normal-text": "var(--popover-foreground)",
          // 通用配色：所有类型统一中性卡片背景 + 中性文字，语义色只体现在图标上
          "--success-bg": "var(--popover)",
          "--success-text": "var(--popover-foreground)",
          "--error-bg": "var(--popover)",
          "--error-text": "var(--popover-foreground)",
          "--warning-bg": "var(--popover)",
          "--warning-text": "var(--popover-foreground)",
          "--info-bg": "var(--popover)",
          "--info-text": "var(--popover-foreground)",
          "--border-radius": "0.375rem",
        } as React.CSSProperties
      }
      toastOptions={{
        classNames: {
          // 无边框 + 自适应宽度（上限 480px / 移动端不贴边）+ 加深的多层阴影
          // center 模式下 sonner 只居中容器，因此同时固定左右距离和居中
          toast:
            "!py-2.5 !px-3.5 !text-xs !gap-1.5 !border-0 !w-fit !max-w-[min(100vw_-_2rem,30rem)] !left-0 !right-0 !mx-auto !shadow-[0_10px_32px_-8px_rgba(0,0,0,0.24),0_4px_12px_-4px_rgba(0,0,0,0.14)]",
          title: "!text-xs !font-medium",
          description: "!text-[11px]",
          success: "![background:var(--success-bg)] ![color:var(--success-text)]",
          error: "![background:var(--error-bg)] ![color:var(--error-text)]",
          warning: "![background:var(--warning-bg)] ![color:var(--warning-text)]",
          info: "![background:var(--info-bg)] ![color:var(--info-text)]",
        },
      }}
      {...props}
    />
  )
}

export { Toaster }
