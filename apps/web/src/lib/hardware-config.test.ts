import { describe, expect, it } from "vitest";
import {
  applyLocksPreset,
  buildHardwareAppliedBackupExportFilename,
  buildHardwareDraftExportFilename,
  buildFixedHardwareCellMappings,
  buildHardwareConfigPayload,
  buildLocksPreset,
  defaultLockerHardwareConfigTemplate,
  diffHardwareConfigValues,
  extractHardwareUnknownFields,
  formatHardwareDisplayCellId,
  formatHardwareValidationIssue,
  formatHardwarePathLabel,
  hardwareDraftStatusLabel,
  isStandardBaudRate,
  normalizeHardwareFormConfig,
  parseHardwareCellNumber,
  resolveHardwareDraftStatus,
  safeParseHardwareJsonDraft,
  serializeHardwareFormConfig,
  stableHardwareConfigString,
  toCanonicalHardwareCellId,
  validateHardwareForm,
} from "@/lib/hardware-config";

describe("hardware-config helpers", () => {
  it("normalizes full backend config into repeatable form fields", () => {
    const form = normalizeHardwareFormConfig({
      version: 2,
      locks: {
        enabled: false,
        profile_name: "locks-v2",
        driver: "sir_legacy",
        controller_address: 3,
        cell_count: 30,
        command_encoding: "hex_bytes",
        open_command_template: "AA BB",
        state_command_template: "CC DD",
        activated_pin_regex: "PIN:(\\d+)",
        button_state_regex: "STATE:(OPEN|CLOSED)",
        button_state_map: {
          OPEN: "opened",
          CLOSED: "closed",
        },
        open_success_patterns: ["OK"],
        open_error_patterns: ["ERR"],
        port_selection: {
          mode: "by_id",
          by_id_path: "/dev/serial/by-id/locks",
        },
        serial: {
          baud_rate: 57600,
          data_bits: 7,
          parity: "even",
          stop_bits: 2,
          command_eol: "\\r",
          frame_eol: "\\n",
          read_timeout_ms: 2500,
        },
        cell_mappings: [{ cell_id: "C01", physical_output: 11 }],
        per_cell_overrides: [{ cell_id: "C02", physical_output: 12, open_command_template: "OPEN 12" }],
      },
      scanner: {
        enabled: true,
        profile_name: "scanner-v1",
        parser_mode: "line",
        default_role: "courier",
        default_type: "qr",
        port_selection: {
          mode: "explicit",
          device_path: "/dev/ttyUSB9",
        },
        serial: {
          baud_rate: 12345,
          data_bits: 8,
          parity: "none",
          stop_bits: 1,
          frame_eol: "\\r\\n",
        },
      },
    });

    expect(form.version).toBe(2);
    expect(form.locks.driver).toBe("sir_legacy");
    expect(form.locks.controller_address).toBe(3);
    expect(form.locks.button_state_map).toEqual([
      { raw_value: "OPEN", mapped_state: "opened" },
      { raw_value: "CLOSED", mapped_state: "closed" },
    ]);
    expect(form.locks.open_success_patterns).toEqual([{ value: "OK" }]);
    expect(form.locks.cell_mappings).toEqual([{ cell_id: "C01", physical_output: 11 }]);
    expect(form.scanner.serial.baud_rate).toBe(12345);
    expect(form.audio.output_device).toBe("hdmi");
  });

  it("serializes form back to backend shape without losing non-standard baud rate", () => {
    const form = normalizeHardwareFormConfig(defaultLockerHardwareConfigTemplate);
    form.locks.profile_name = "locks-v3";
    form.locks.button_state_map = [{ raw_value: "OPEN", mapped_state: "opened" }];
    form.locks.open_success_patterns = [{ value: "OK" }];
    form.locks.port_selection.mode = "by_vid_pid";
    form.locks.port_selection.vid_pid = "1A86:7523";
    form.scanner.serial.baud_rate = 12345;
    form.audio.output_device = "custom_sink";
    form.audio.custom_pulse_sink = "alsa_output.monitor";

    const serialized = serializeHardwareFormConfig(form);

    expect(serialized).toMatchObject({
      version: 1,
      locks: {
        profile_name: "locks-v3",
        driver: "sir_legacy",
        controller_address: 1,
        button_state_map: {
          OPEN: "opened",
        },
        open_success_patterns: ["OK"],
        port_selection: {
          mode: "by_vid_pid",
          vid_pid: "1A86:7523",
        },
      },
      scanner: {
        serial: {
          baud_rate: 12345,
        },
      },
      audio: {
        output_device: "custom_sink",
        custom_pulse_sink: "alsa_output.monitor",
      },
    });
  });

  it("reports client-side issues for active required fields and invalid rows", () => {
    const form = normalizeHardwareFormConfig(defaultLockerHardwareConfigTemplate);
    form.locks.controller_address = 0;
    form.locks.port_selection.mode = "explicit";
    form.locks.port_selection.device_path = "";
    form.locks.button_state_map = [{ raw_value: "", mapped_state: "closed" }];
    form.locks.cell_mappings = [{ cell_id: "", physical_output: null }];
    form.locks.per_cell_overrides = [{ cell_id: "", physical_output: 5000, open_command_template: "", state_command_template: "" }];
    form.audio.output_device = "custom_sink";
    form.audio.custom_pulse_sink = "";

    const issues = validateHardwareForm(form);

    expect(issues).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ field: "locks.controller_address" }),
        expect.objectContaining({ field: "locks.port_selection.device_path" }),
        expect.objectContaining({ field: "locks.button_state_map[0].raw_value" }),
        expect.objectContaining({ field: "locks.cell_mappings[0].cell_id" }),
        expect.objectContaining({ field: "locks.cell_mappings[0].physical_output" }),
        expect.objectContaining({ field: "locks.per_cell_overrides[0].cell_id" }),
        expect.objectContaining({ field: "locks.per_cell_overrides[0].physical_output" }),
        expect.objectContaining({ field: "audio.custom_pulse_sink" }),
      ]),
    );
  });

  it("defaults missing audio config to hdmi", () => {
    const form = normalizeHardwareFormConfig({
      version: 1,
      locks: {},
      scanner: {},
    });

    expect(form.audio).toEqual({
      output_device: "hdmi",
      custom_pulse_sink: "",
    });
  });

  it("does not require SIR command template for upus driver", () => {
    const form = normalizeHardwareFormConfig(defaultLockerHardwareConfigTemplate);
    form.locks.driver = "upus_skb_v3";
    form.locks.open_command_template = "";
    form.locks.controller_address = 7;

    const issues = validateHardwareForm(form);

    expect(issues.some((issue) => issue.field === "locks.open_command_template")).toBe(false);
    expect(issues.some((issue) => issue.field === "locks.controller_address")).toBe(false);
  });

  it("builds SIR and UPUS presets without discarding mapping state on apply", () => {
    const upus = buildLocksPreset("upus_skb_v3");
    expect(upus.driver).toBe("upus_skb_v3");
    expect(upus.controller_address).toBe(1);
    expect(upus.open_command_template).toBe("");

    const form = normalizeHardwareFormConfig(defaultLockerHardwareConfigTemplate);
    form.locks.cell_mappings = [{ cell_id: "C01", physical_output: 11 }];
    const applied = applyLocksPreset(form, "upus_skb_v3");

    expect(applied.locks.driver).toBe("upus_skb_v3");
    expect(applied.locks.cell_mappings).toEqual([{ cell_id: "C01", physical_output: 11 }]);
  });

  it("maps backend validation path to readable field label", () => {
    expect(
      formatHardwareValidationIssue("$.locks.serial.baud_rate", "Значение должно быть положительным."),
    ).toBe("Скорость порта: Значение должно быть положительным.");
    expect(
      formatHardwareValidationIssue("$.locks.cell_mappings[0].cell_id", "Поле обязательно."),
    ).toBe("ID ячейки: Поле обязательно.");
  });

  it("builds a stable diff for previewing outgoing json", () => {
    const base = normalizeHardwareFormConfig(defaultLockerHardwareConfigTemplate);
    const target = normalizeHardwareFormConfig(defaultLockerHardwareConfigTemplate);
    target.locks.cell_mappings.push({ cell_id: "C01", physical_output: 1 });
    target.locks.per_cell_overrides.push({
      cell_id: "C02",
      physical_output: 2,
      open_command_template: "OPEN 2",
      state_command_template: "",
    });

    const diff = diffHardwareConfigValues(base, target);

    expect(diff.some((item) => item.path === "$.locks.cell_mappings[0].cell_id")).toBe(true);
    expect(diff.some((item) => item.path === "$.locks.per_cell_overrides[0].open_command_template")).toBe(true);
    expect(formatHardwarePathLabel("$.locks.cell_mappings[0].cell_id")).toBe("ID ячейки");
  });

  it("derives compact header status from dirty/apply state", () => {
    expect(hardwareDraftStatusLabel(resolveHardwareDraftStatus({ hasUnsavedChanges: true, applyStatus: "applied" }))).toBe(
      "Есть изменения",
    );
    expect(hardwareDraftStatusLabel(resolveHardwareDraftStatus({ hasUnsavedChanges: false, applyStatus: "failed" }))).toBe(
      "Ошибка отправки",
    );
    expect(hardwareDraftStatusLabel(resolveHardwareDraftStatus({ hasUnsavedChanges: false, applyStatus: "applied" }))).toBe(
      "Отправлено",
    );
  });

  it("recognizes standard baud rates", () => {
    expect(isStandardBaudRate(9600)).toBe(true);
    expect(isStandardBaudRate(12345)).toBe(false);
  });

  it("produces stable string for draft comparison via serialized payload", () => {
    const first = serializeHardwareFormConfig(normalizeHardwareFormConfig(defaultLockerHardwareConfigTemplate));
    const second = serializeHardwareFormConfig(normalizeHardwareFormConfig(defaultLockerHardwareConfigTemplate));

    expect(stableHardwareConfigString(first)).toBe(stableHardwareConfigString(second));
  });

  it("extracts unsupported keys from nested objects and array rows", () => {
    const unknownFields = extractHardwareUnknownFields({
      version: 1,
      locks: {
        enabled: true,
        driver: "upus_skb_v3",
        controller_address: 9,
        command_encoding: "ascii_template",
        open_command_template: "OPEN {{cell.physical}}",
        port_selection: { mode: "auto" },
        serial: { baud_rate: 9600, data_bits: 8, parity: "none", stop_bits: 1 },
        cell_count: 24,
        cell_mappings: [{ cell_id: "C01", physical_output: 1, vendor_slot: "A-1" }],
        extra_lock_flag: { enabled: true },
      },
      scanner: {
        enabled: true,
        parser_mode: "line",
        default_role: "auto",
        default_type: "raw",
        port_selection: { mode: "auto" },
        serial: { baud_rate: 9600, data_bits: 8, parity: "none", stop_bits: 1 },
      },
      unsupported_root: ["demo"],
    });

    expect(unknownFields).toEqual([
      { path: "$.locks.cell_mappings[0].vendor_slot", raw_json: "\"A-1\"" },
      { path: "$.locks.extra_lock_flag", raw_json: "{\n  \"enabled\": true\n}" },
      { path: "$.unsupported_root", raw_json: "[\n  \"demo\"\n]" },
    ]);
  });

  it("does not treat legacy button_state_map array as unsupported payload override", () => {
    const unknownFields = extractHardwareUnknownFields({
      version: 1,
      locks: {
        enabled: true,
        driver: "sir_legacy",
        controller_address: 1,
        cell_count: 24,
        command_encoding: "ascii_template",
        open_command_template: "OPEN {{cell.physical}}",
        button_state_map: [{ raw_value: "OPEN", mapped_state: "opened" }],
        port_selection: { mode: "auto" },
        serial: { baud_rate: 9600, data_bits: 8, parity: "none", stop_bits: 1 },
      },
      scanner: {
        enabled: true,
        parser_mode: "line",
        default_role: "auto",
        default_type: "raw",
        port_selection: { mode: "auto" },
        serial: { baud_rate: 9600, data_bits: 8, parity: "none", stop_bits: 1 },
      },
    });

    expect(unknownFields.some((entry) => entry.path === "$.locks.button_state_map")).toBe(false);
  });

  it("builds outgoing payload without losing unsupported keys", () => {
    const rawConfig = {
      version: 1,
      locks: {
        enabled: true,
        profile_name: "locks-v5",
        driver: "sir_legacy",
        controller_address: 1,
        cell_count: 24,
        command_encoding: "ascii_template",
        open_command_template: "OPEN {{cell.physical}}",
        port_selection: { mode: "auto" },
        serial: { baud_rate: 9600, data_bits: 8, parity: "none", stop_bits: 1 },
        cell_mappings: [{ cell_id: "C01", physical_output: 1, vendor_slot: "A-1" }],
      },
      scanner: {
        enabled: true,
        parser_mode: "line",
        default_role: "auto",
        default_type: "raw",
        port_selection: { mode: "auto" },
        serial: { baud_rate: 9600, data_bits: 8, parity: "none", stop_bits: 1 },
      },
      vendor_block: {
        note: "keep-me",
      },
    };

    const form = normalizeHardwareFormConfig(rawConfig);
    form.locks.profile_name = "locks-v6";
    const result = buildHardwareConfigPayload(form, extractHardwareUnknownFields(rawConfig));

    expect(result.issues).toEqual([]);
    expect(result.payload).toMatchObject({
      version: 1,
      locks: {
        profile_name: "locks-v6",
        cell_mappings: [{ cell_id: "C01", physical_output: 1, vendor_slot: "A-1" }],
      },
      vendor_block: {
        note: "keep-me",
      },
    });
  });

  it("reports parse issues for unsupported json entries", () => {
    const form = normalizeHardwareFormConfig(defaultLockerHardwareConfigTemplate);
    const result = buildHardwareConfigPayload(form, [{ path: "$.vendor_block", raw_json: "{bad json" }]);

    expect(result.payload).toBeNull();
    expect(result.issues).toEqual([
      {
        field: "$.vendor_block",
        message: "Значение должно быть корректным JSON.",
      },
    ]);
  });

  it("builds fixed mapping rows and preserves out-of-range rows", () => {
    const mapping = buildFixedHardwareCellMappings({
      cellCount: 3,
      mappings: [
        { cell_id: "C01", physical_output: 10 },
        { cell_id: "C2", physical_output: 20 },
        { cell_id: "C10", physical_output: 100 },
      ],
    });

    expect(mapping.fixed).toEqual([
      { cell_id: "C01", physical_output: 10 },
      { cell_id: "C02", physical_output: 20 },
      { cell_id: "C03", physical_output: 3 },
    ]);
    expect(mapping.preserved).toEqual([{ cell_id: "C10", physical_output: 100 }]);
  });

  it("formats and parses cell ids for display/canonical views", () => {
    expect(parseHardwareCellNumber("C01")).toBe(1);
    expect(parseHardwareCellNumber("c7")).toBe(7);
    expect(parseHardwareCellNumber("X1")).toBeNull();
    expect(toCanonicalHardwareCellId(3)).toBe("C03");
    expect(formatHardwareDisplayCellId("C03")).toBe("C3");
  });

  it("parses raw json draft and rejects non-object roots", () => {
    expect(safeParseHardwareJsonDraft("{\"version\":1}")).toEqual({
      ok: true,
      value: { version: 1 },
    });
    expect(safeParseHardwareJsonDraft("[]")).toEqual({
      ok: false,
      error: "Корневой элемент JSON должен быть объектом вида { ... }.",
    });
    expect(safeParseHardwareJsonDraft("{bad")).toEqual({
      ok: false,
      error: "Не удалось разобрать JSON. Проверьте синтаксис черновика.",
    });
  });

  it("builds hardware draft export filename with locker ref, version and datetime", () => {
    const filename = buildHardwareDraftExportFilename({
      lockerRef: "LKR-001",
      version: 7,
      date: new Date("2026-04-10T12:34:56"),
    });

    expect(filename).toBe("LKR-001_v7_черновик_2026-04-10_12-34-56.json");
  });

  it("builds applied backup filename with locker ref, revision and datetime", () => {
    const filename = buildHardwareAppliedBackupExportFilename({
      lockerRef: "LKR-001",
      revision: "admin_web-20260410T132737320739Z",
      date: new Date("2026-04-10T12:34:56"),
    });

    expect(filename).toBe("LKR-001_admin_web-20260410T132737320739Z_текущая-конфигурация-постамата_2026-04-10_12-34-56.json");
  });
});
