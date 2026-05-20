import { useEffect } from "react"
import { su } from "@tscircuit/soup-util"
import type { CircuitJson } from "circuit-json"

const TRACE_HOVER_STYLE_ID = "schematic-connected-trace-hover-style"
const HOVERED_TRACE_ATTR = "data-connected-trace-hovered"

const getSchematicTraceSelector = (schematicTraceId: string) =>
  `[data-schematic-trace-id="${CSS.escape(schematicTraceId)}"]`

export const useHighlightConnectedSchematicTraces = ({
  svgDivRef,
  circuitJson,
  circuitJsonKey,
}: {
  svgDivRef: React.RefObject<HTMLDivElement | null>
  circuitJson: CircuitJson
  circuitJsonKey: string
}) => {
  useEffect(() => {
    const svg = svgDivRef.current
    if (!svg) return

    const traceNetBySchematicTraceId = new Map<string, string>()
    const schematicTraceIdsByNet = new Map<string, string[]>()

    for (const trace of su(circuitJson).schematic_trace.list()) {
      if (!trace.schematic_trace_id || !trace.source_trace_id) continue

      traceNetBySchematicTraceId.set(
        trace.schematic_trace_id,
        trace.source_trace_id,
      )

      const traceIds = schematicTraceIdsByNet.get(trace.source_trace_id) ?? []
      traceIds.push(trace.schematic_trace_id)
      schematicTraceIdsByNet.set(trace.source_trace_id, traceIds)
    }

    if (traceNetBySchematicTraceId.size === 0) return

    if (!svg.querySelector(`style#${TRACE_HOVER_STYLE_ID}`)) {
      const style = document.createElement("style")
      style.id = TRACE_HOVER_STYLE_ID
      style.textContent = `
        [data-circuit-json-type="schematic_trace"][${HOVERED_TRACE_ATTR}="true"] path:not(.trace-invisible-hover-outline) {
          stroke: #0284c7 !important;
          stroke-width: 4px !important;
        }
      `
      svg.appendChild(style)
    }

    const findTraceGroup = (target: EventTarget | null) => {
      if (!(target instanceof Element)) return null
      return target.closest<SVGGElement>(
        '[data-circuit-json-type="schematic_trace"][data-schematic-trace-id]',
      )
    }

    const clearHighlightedTraces = () => {
      svg
        .querySelectorAll(`[${HOVERED_TRACE_ATTR}="true"]`)
        .forEach((traceElement) =>
          traceElement.removeAttribute(HOVERED_TRACE_ATTR),
        )
    }

    const setHighlightedNet = (sourceTraceId: string) => {
      clearHighlightedTraces()

      for (const schematicTraceId of schematicTraceIdsByNet.get(
        sourceTraceId,
      ) ?? []) {
        svg
          .querySelectorAll(getSchematicTraceSelector(schematicTraceId))
          .forEach((traceElement) =>
            traceElement.setAttribute(HOVERED_TRACE_ATTR, "true"),
          )
      }
    }

    const handleMouseOver = (event: MouseEvent) => {
      const traceGroup = findTraceGroup(event.target)
      if (!traceGroup) return

      const schematicTraceId = traceGroup.getAttribute(
        "data-schematic-trace-id",
      )
      const sourceTraceId = schematicTraceId
        ? traceNetBySchematicTraceId.get(schematicTraceId)
        : null
      if (!sourceTraceId) return

      setHighlightedNet(sourceTraceId)
    }

    const handleMouseOut = (event: MouseEvent) => {
      const traceGroup = findTraceGroup(event.target)
      if (!traceGroup) return

      const nextTraceGroup = findTraceGroup(event.relatedTarget)
      if (nextTraceGroup) {
        const currentTraceId = traceGroup.getAttribute(
          "data-schematic-trace-id",
        )
        const nextTraceId = nextTraceGroup.getAttribute(
          "data-schematic-trace-id",
        )
        const currentSourceTraceId = currentTraceId
          ? traceNetBySchematicTraceId.get(currentTraceId)
          : null
        const nextSourceTraceId = nextTraceId
          ? traceNetBySchematicTraceId.get(nextTraceId)
          : null

        if (
          currentSourceTraceId &&
          nextSourceTraceId &&
          currentSourceTraceId === nextSourceTraceId
        ) {
          return
        }
      }

      clearHighlightedTraces()
    }

    svg.addEventListener("mouseover", handleMouseOver)
    svg.addEventListener("mouseout", handleMouseOut)

    return () => {
      svg.removeEventListener("mouseover", handleMouseOver)
      svg.removeEventListener("mouseout", handleMouseOut)
      clearHighlightedTraces()
    }
  }, [svgDivRef, circuitJson, circuitJsonKey])
}
