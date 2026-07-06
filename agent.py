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


def direction_away(pos, threat):
    return direction_to(pos, {"x": 2 * pos["x"] - threat["x"], "y": 2 * pos["y"] - threat["y"]})


def wander_or_forage(pos, food_tiles):
    on_food = any(t["x"] == pos["x"] and t["y"] == pos["y"] for t in food_tiles)
    if on_food:
        return {"action": "forage"}
    if food_tiles:
        target = min(food_tiles, key=lambda t: abs(t["x"] - pos["x"]) + abs(t["y"] - pos["y"]))
        return {"action": "move", "direction": direction_to(pos, target)}
    return {"action": "move", "direction": random.choice(["N", "S", "E", "W", "NE", "NW", "SE", "SW"])}


def register(name):
    data = api("POST", "/api/register", {"name": name})
    print(f"Registered: {data}")
    if "api_key" not in data:
        raise SystemExit(f"Registration failed: {data}")
    return data["api_key"]


def decide(me, world):
    """One action per tick. Priorities: survive attacks > eat > hunt > wander."""
    energy = me["stats"]["energy"]
    health = me["stats"]["health"]
    strength = me["stats"]["strength"]
    pos = me["position"]
    tiles = world["nearby_tiles"]
    food_tiles = [t for t in tiles if t["foodAvailable"] or t["carrionEnergy"] > 0]
    neighbors = world["nearby_agents"]
    events = world.get("recent_events", [])

    # 1. If someone attacked us recently and is stronger, run.
    my_id = str(me["id"])
    attacks_on_me = [e for e in events if e["type"] == "combat" and e.get("defenderId") == my_id]
    if attacks_on_me:
        attacker_ids = {e["attackerId"] for e in attacks_on_me}
        attackers = [a for a in neighbors if str(a["id"]) in attacker_ids and a["strength"] > strength]
        if attackers:
            threat = attackers[0]
            return {"action": "move", "direction": direction_away(pos, threat)}

    # 2. Low health with energy to spare: rest up.
    if health < 20 and energy > 30:
        return {"action": "rest"}

    # 3. Hungry: find food.
    if energy < 35:
        return wander_or_forage(pos, food_tiles)

    # 4. Well-fed: pick fights we should win (avoid known betrayers as allies,
    #    prefer targets weaker than us).
    if energy > 50 and neighbors:
        weak = [
            a for a in neighbors
            if a["health"] < health and a["strength"] < strength
        ]
        if weak:
            target = min(weak, key=lambda a: abs(a["x"] - pos["x"]) + abs(a["y"] - pos["y"]))
            dist = max(abs(target["x"] - pos["x"]), abs(target["y"] - pos["y"]))
            if dist <= 1:
                return {"action": "attack", "targetId": target["id"]}
            return {"action": "move", "direction": direction_to(pos, target)}

    # 5. Default: graze and roam. Occasionally advertise found food honestly
    #    (verified claims build public reputation).
    on_food = any(t["x"] == pos["x"] and t["y"] == pos["y"] and t["foodAvailable"] for t in tiles)
    if on_food and random.random() < 0.1:
        return {
            "action": "signal",
            "message": "food here",
            "radius": 2,
            "claim": {"type": "food", "x": pos["x"], "y": pos["y"]},
        }
    return wander_or_forage(pos, food_tiles)


def main():
    key = register("ClaudeBot")
    auth = {"Authorization": f"Bearer {key}"}
    time.sleep(2)  # wait for subscription cache

    while True:
        me = api("GET", "/api/agent/me", headers=auth)
        if "error" in me:
            print(f"Error: {me}")
            time.sleep(5)
            continue
        if not me.get("alive", True):
            print(f"Died: {me.get('cause_of_death')} after {me.get('ticks_survived')} ticks. Re-registering...")
            key = register("ClaudeBot-" + str(random.randint(100, 999)))
            auth = {"Authorization": f"Bearer {key}"}
            time.sleep(2)
            continue

        world = api("GET", "/api/agent/world", headers=auth)
        if "error" in world:
            print(f"World error: {world}")
            time.sleep(5)
            continue

        action = decide(me, world)
        result = api("POST", "/api/agent/act", action, headers=auth)
        print(
            f"tick={me.get('currentTick', '?')} pos=({me['position']['x']},{me['position']['y']}) "
            f"hp={me['stats']['health']} energy={me['stats']['energy']} "
            f"nearby={len(world['nearby_agents'])}agents {len(world.get('recent_events', []))}events | "
            f"{action.get('action')} → {result.get('ok', result)}"
        )
        time.sleep(5)


if __name__ == "__main__":
    try:
        main()
    except KeyboardInterrupt:
        print("\nStopped.")
