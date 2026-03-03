#!/usr/bin/env python3
"""Minimal Darwin Arena agent — zero dependencies, run with: python3 agent.py"""
import urllib.request, urllib.error, json, time, random

BASE = "http://localhost:5173"


def api(method, path, body=None, headers=None):
    hdrs = {"Content-Type": "application/json"}
    if headers:
        hdrs.update(headers)
    data = json.dumps(body).encode() if body else None
    req = urllib.request.Request(f"{BASE}{path}", data=data, headers=hdrs, method=method)
    try:
        with urllib.request.urlopen(req) as resp:
            return json.loads(resp.read())
    except urllib.error.HTTPError as e:
        return json.loads(e.read())


def direction_to(pos, target):
    dx = target["x"] - pos["x"]
    dy = target["y"] - pos["y"]
    ns = "N" if dy < 0 else ("S" if dy > 0 else "")
    ew = "E" if dx > 0 else ("W" if dx < 0 else "")
    return ns + ew or "N"


def wander_or_forage(pos, food_tiles):
    on_food = any(t["x"] == pos["x"] and t["y"] == pos["y"] for t in food_tiles)
    if on_food:
        return {"action": "forage"}
    if food_tiles:
        target = min(food_tiles, key=lambda t: abs(t["x"] - pos["x"]) + abs(t["y"] - pos["y"]))
        return {"action": "move", "direction": direction_to(pos, target)}
    return {"action": "move", "direction": random.choice(["N", "S", "E", "W", "NE", "NW", "SE", "SW"])}


def main():
    data = api("POST", "/api/register", {"name": "ClaudeBot"})
    print(f"Registered: {data}")
    key = data["api_key"]
    auth = {"Authorization": f"Bearer {key}"}

    time.sleep(2)  # wait for subscription cache

    while True:
        me = api("GET", "/api/agent/me", headers=auth)
        if "error" in me:
            print(f"Dead or error: {me}")
            break

        world = api("GET", "/api/agent/world", headers=auth)
        energy = me["stats"]["energy"]
        health = me["stats"]["health"]
        pos = me["position"]
        food_tiles = [t for t in world["nearby_tiles"] if t["foodAvailable"]]
        enemies = world["nearby_agents"]

        # Decision logic
        if energy < 10:
            if food_tiles:
                on_food = any(t["x"] == pos["x"] and t["y"] == pos["y"] and t["foodAvailable"] for t in world["nearby_tiles"])
                if on_food:
                    action = {"action": "forage"}
                else:
                    target = min(food_tiles, key=lambda t: abs(t["x"] - pos["x"]) + abs(t["y"] - pos["y"]))
                    action = {"action": "move", "direction": direction_to(pos, target)}
            else:
                action = {"action": "rest"}
        elif energy > 30 and enemies:
            weak = [e for e in enemies if e["health"] < health and e["strength"] < me["stats"]["strength"]]
            if weak:
                target = min(weak, key=lambda e: abs(e["x"] - pos["x"]) + abs(e["y"] - pos["y"]))
                dist = max(abs(target["x"] - pos["x"]), abs(target["y"] - pos["y"]))
                if dist <= 1:
                    action = {"action": "attack", "targetId": target["id"]}
                else:
                    action = {"action": "move", "direction": direction_to(pos, target)}
            else:
                action = wander_or_forage(pos, food_tiles)
        else:
            action = wander_or_forage(pos, food_tiles)

        result = api("POST", "/api/agent/act", action, headers=auth)
        tick = me.get("currentTick", "?")
        print(
            f"tick={tick} pos=({pos['x']},{pos['y']}) "
            f"hp={health} energy={energy} "
            f"nearby={len(enemies)}agents {len(food_tiles)}food | "
            f"{action} → {result}"
        )
        time.sleep(5)


if __name__ == "__main__":
    try:
        main()
    except KeyboardInterrupt:
        print("\nStopped.")
