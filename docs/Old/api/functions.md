---
title: Functions
weight: 2
---

# Functions

Below is a documented set of functions. Use this as a template.

## `math.add(a, b)`

Adds two numbers.

```lua
--- Adds two numbers
-- @param a number
-- @param b number
-- @return number
function math.add(a, b)
  return a + b
end
```

## `vec3.distance(a, b)`

Computes Euclidean distance between 3D points `a` and `b`.

```lua
--- Distance between two vec3 positions
-- @param a table: {x, y, z}
-- @param b table: {x, y, z}
-- @return number
function vec3.distance(a, b)
  local dx = a.x - b.x
  local dy = a.y - b.y
  local dz = a.z - b.z
  return math.sqrt(dx*dx + dy*dy + dz*dz)
end
```
