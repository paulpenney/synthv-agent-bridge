-- SynthV Agent Bridge
-- Names this SynthV instance, so its Bridge uses its own IPC channel ("synthv-agent-bridge.<name>.*").
-- Several SynthV instances in one host (one per DAW track) can then all stay connected; an MCP server
-- reaches one with SYNTHV_AGENT_BRIDGE_INSTANCE=<name>. The name is project script data, saved with the
-- project. An empty name returns this instance to the default channel.
-- SPDX-License-Identifier: Apache-2.0

local BRIDGE_NAME = "SynthV Agent Bridge"
local INSTANCE_KEY = "synthv-agent-bridge.instance"

function getClientInfo()
    return {
        name = "Set SynthV Agent Bridge Instance Name",
        author = "Pengjie Zhou",
        category = "SynthV Agent Bridge",
        versionNumber = 1,
        minEditorVersion = 0x020101,
    }
end

function getTranslations(_language_code)
    return {}
end

local function trim(value)
    return (tostring(value or ""):gsub("^%s+", ""):gsub("%s+$", ""))
end

function main()
    local project = SV:getProject()
    local current = ""
    if project:hasScriptData(INSTANCE_KEY) then
        current = trim(project:getScriptData(INSTANCE_KEY))
    end
    local entered = SV:showInputBox(
        BRIDGE_NAME,
        "Name this SynthV instance (1-40 letters, digits, _ or -), for example Lead or Choir1.\n" ..
            "Leave it empty to use the default channel.",
        current
    )
    if entered == nil then
        SV:finish()
        return
    end
    local name = trim(entered)
    if name == current then
        SV:finish()
        return
    end
    if name ~= "" and (#name > 40 or not name:match("^[%w_%-]+$")) then
        SV:showMessageBox(BRIDGE_NAME, "Use 1-40 letters, digits, _ or -. The name was not changed.")
        SV:finish()
        return
    end
    if name == "" and not SV:showOkCancelBox(BRIDGE_NAME, "Return this SynthV to the default channel?") then
        SV:finish()
        return
    end

    project:newUndoRecord()
    if name == "" then
        project:removeScriptData(INSTANCE_KEY)
    else
        project:setScriptData(INSTANCE_KEY, name)
    end
    SV:showMessageBox(
        BRIDGE_NAME,
        (name == "" and "This SynthV uses the default channel." or ("This SynthV is named " .. name .. ".")) ..
            "\nIf the Bridge is running here, stop it and start it again to switch channels. " ..
            "Save the project to keep the name."
    )
    SV:finish()
end
