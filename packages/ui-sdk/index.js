import source from "./components.json" with { type: "json" };

export function listComponents({ category, query = "" } = {}) {
  const needle = query.trim().toLowerCase();
  return structuredClone(
    source.components.filter(
      (component) =>
        (!category || (component.category ?? "Components") === category) &&
        [component.name, component.useWhen, component.description].some(
          (value) => value?.toLowerCase().includes(needle),
        ),
    ),
  );
}

export function getComponent(name) {
  const component = source.components.find(
    (entry) => entry.name.toLowerCase() === name.trim().toLowerCase(),
  );
  return component && structuredClone(component);
}
