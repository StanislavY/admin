export type PortSelectionMode = "auto" | "explicit" | "by_id" | "by_vid_pid";
export type LockerParity = "none" | "even" | "odd" | "space";
export type LocksDriver = "sir_legacy" | "upus_skb_v3";
export type ScannerParserMode = "line";
export type ScannerDefaultRole = "auto" | "buyer" | "courier" | "engineer";
export type ScannerDefaultType = "raw" | "qr" | "barcode";
export type HardwareAudioOutputDevice = "auto" | "hdmi" | "analog_speaker" | "analog_headphones" | "custom_sink";
export type CommandEncoding = "ascii_template" | "hex_bytes";
export type MappedButtonState = "closed" | "opened" | "opening";
export type HardwareDraftStatus = "draft" | "dirty" | "applied" | "failed";
export type LocksProfilePreset = "sir_legacy" | "upus_skb_v3";

export type SelectOption<T extends string | number> = {
  value: T;
  label: string;
};

export type HardwareFieldMeta = {
  label: string;
  tooltip: string;
  placeholder?: string;
  helperText?: string;
  whenToChange: string;
  options?: Array<SelectOption<string | number>>;
};

export type HardwareValidationIssue = {
  field: string;
  message: string;
};

export type HardwareUnknownFieldEntry = {
  path: string;
  raw_json: string;
};

export type HardwarePayloadBuildResult = {
  payload: Record<string, unknown> | null;
  issues: HardwareValidationIssue[];
};

export type HardwareJsonDraftParseResult =
  | { ok: true; value: Record<string, unknown> }
  | { ok: false; error: string };

export type HardwareDraftExportFilenameOptions = {
  lockerRef: string;
  version: number;
  date: Date;
};

export type HardwareAppliedBackupExportFilenameOptions = {
  lockerRef: string;
  revision?: string | null;
  date: Date;
};

export type HardwareFormPortSelection = {
  mode: PortSelectionMode;
  device_path: string;
  by_id_path: string;
  vid_pid: string;
};

export type HardwareFormSerial = {
  baud_rate: number;
  data_bits: number;
  parity: LockerParity;
  stop_bits: number;
  command_eol: string;
  frame_eol: string;
  read_timeout_ms: number | null;
};

export type HardwareButtonStateMapEntry = {
  raw_value: string;
  mapped_state: MappedButtonState;
};

export type HardwareCellMappingEntry = {
  cell_id: string;
  physical_output: number | null;
};

export type HardwareCellOverrideEntry = {
  cell_id: string;
  physical_output: number | null;
  open_command_template: string;
  state_command_template: string;
};

export type HardwareStringListEntry = {
  value: string;
};

export type LockerLocksForm = {
  enabled: boolean;
  profile_name: string;
  driver: LocksDriver;
  controller_address: number;
  cell_count: number;
  command_encoding: CommandEncoding;
  open_command_template: string;
  state_command_template: string;
  activated_pin_regex: string;
  button_state_regex: string;
  button_state_map: HardwareButtonStateMapEntry[];
  open_success_patterns: HardwareStringListEntry[];
  open_error_patterns: HardwareStringListEntry[];
  port_selection: HardwareFormPortSelection;
  serial: HardwareFormSerial;
  cell_mappings: HardwareCellMappingEntry[];
  per_cell_overrides: HardwareCellOverrideEntry[];
};

export type LockerScannerForm = {
  enabled: boolean;
  profile_name: string;
  parser_mode: ScannerParserMode;
  default_role: ScannerDefaultRole;
  default_type: ScannerDefaultType;
  port_selection: HardwareFormPortSelection;
  serial: HardwareFormSerial;
};

export type LockerAudioForm = {
  output_device: HardwareAudioOutputDevice;
  custom_pulse_sink: string;
};

export type LockerHardwareFormConfig = {
  version: number;
  locks: LockerLocksForm;
  scanner: LockerScannerForm;
  audio: LockerAudioForm;
};

export const STANDARD_BAUD_RATES = [1200, 2400, 4800, 9600, 19200, 38400, 57600, 115200] as const;

export const PORT_SELECTION_MODE_OPTIONS: SelectOption<PortSelectionMode>[] = [
  { value: "auto", label: "Автоопределение" },
  { value: "explicit", label: "Точный путь" },
  { value: "by_id", label: "Путь by-id" },
  { value: "by_vid_pid", label: "По VID:PID" },
];

export const PARITY_OPTIONS: SelectOption<LockerParity>[] = [
  { value: "none", label: "none" },
  { value: "even", label: "even" },
  { value: "odd", label: "odd" },
  { value: "space", label: "space" },
];

export const LOCKS_DRIVER_OPTIONS: SelectOption<LocksDriver>[] = [
  { value: "sir_legacy", label: "sir_legacy" },
  { value: "upus_skb_v3", label: "upus_skb_v3" },
];

export const LOCKS_PROFILE_PRESET_OPTIONS: SelectOption<LocksProfilePreset>[] = [
  { value: "sir_legacy", label: "SIR (legacy)" },
  { value: "upus_skb_v3", label: "UPUS-SKB V3" },
];

export const COMMAND_ENCODING_OPTIONS: SelectOption<CommandEncoding>[] = [
  { value: "ascii_template", label: "ascii_template" },
  { value: "hex_bytes", label: "hex_bytes" },
];

export const SCANNER_ROLE_OPTIONS: SelectOption<ScannerDefaultRole>[] = [
  { value: "auto", label: "auto" },
  { value: "buyer", label: "buyer" },
  { value: "courier", label: "courier" },
  { value: "engineer", label: "engineer" },
];

export const SCANNER_TYPE_OPTIONS: SelectOption<ScannerDefaultType>[] = [
  { value: "raw", label: "raw" },
  { value: "qr", label: "qr" },
  { value: "barcode", label: "barcode" },
];

export const HARDWARE_AUDIO_OUTPUT_OPTIONS: SelectOption<HardwareAudioOutputDevice>[] = [
  { value: "hdmi", label: "HDMI" },
  { value: "analog_speaker", label: "Analog speaker" },
  { value: "analog_headphones", label: "Analog headphones" },
  { value: "custom_sink", label: "Custom sink" },
  { value: "auto", label: "Auto" },
];

export const SCANNER_PARSER_MODE_OPTIONS: SelectOption<ScannerParserMode>[] = [
  { value: "line", label: "line" },
];

export const BUTTON_STATE_OPTIONS: SelectOption<MappedButtonState>[] = [
  { value: "closed", label: "closed" },
  { value: "opened", label: "opened" },
  { value: "opening", label: "opening" },
];

export const defaultLockerHardwareConfigTemplate: LockerHardwareFormConfig = {
  version: 1,
  locks: {
    enabled: true,
    profile_name: "",
    driver: "sir_legacy",
    controller_address: 1,
    cell_count: 24,
    command_encoding: "ascii_template",
    open_command_template: "OPEN {{cell.physical}}",
    state_command_template: "",
    activated_pin_regex: "",
    button_state_regex: "",
    button_state_map: [],
    open_success_patterns: [],
    open_error_patterns: [],
    port_selection: {
      mode: "auto",
      device_path: "",
      by_id_path: "",
      vid_pid: "",
    },
    serial: {
      baud_rate: 9600,
      data_bits: 8,
      parity: "none",
      stop_bits: 1,
      command_eol: "\\r\\n",
      frame_eol: "",
      read_timeout_ms: null,
    },
    cell_mappings: [],
    per_cell_overrides: [],
  },
  scanner: {
    enabled: true,
    profile_name: "",
    parser_mode: "line",
    default_role: "auto",
    default_type: "raw",
    port_selection: {
      mode: "auto",
      device_path: "",
      by_id_path: "",
      vid_pid: "",
    },
    serial: {
      baud_rate: 9600,
      data_bits: 8,
      parity: "none",
      stop_bits: 1,
      command_eol: "",
      frame_eol: "\\r\\n",
      read_timeout_ms: null,
    },
  },
  audio: {
    output_device: "hdmi",
    custom_pulse_sink: "",
  },
};

export function buildLocksPreset(preset: LocksProfilePreset): LockerLocksForm {
  const base = cloneHardwareFormConfig(defaultLockerHardwareConfigTemplate).locks;
  if (preset === "upus_skb_v3") {
    return {
      ...base,
      profile_name: "upus-skb-v3",
      driver: "upus_skb_v3",
      controller_address: 1,
      command_encoding: "hex_bytes",
      open_command_template: "",
      state_command_template: "",
      activated_pin_regex: "",
      button_state_regex: "",
      button_state_map: [],
      open_success_patterns: [],
      open_error_patterns: [],
      serial: {
        ...base.serial,
        command_eol: "",
        frame_eol: "",
        baud_rate: 9600,
        data_bits: 8,
        parity: "none",
        stop_bits: 1,
      },
    };
  }

  return {
    ...base,
    profile_name: "sir-legacy",
    driver: "sir_legacy",
    controller_address: 1,
    command_encoding: "ascii_template",
    open_command_template: "{{cell.physical}}",
    state_command_template: "",
    activated_pin_regex: "(?i)^Activated pin (\\d+)$",
    button_state_regex: "^Button\\s+(\\d+)\\s*:\\s*(.+)$",
    button_state_map: [
      { raw_value: "ON", mapped_state: "closed" },
      { raw_value: "OFF", mapped_state: "opened" },
      { raw_value: "OPENING", mapped_state: "opening" },
    ],
    open_success_patterns: [{ value: "OPENED:" }, { value: "Activated pin " }],
    open_error_patterns: [],
  };
}

export function applyLocksPreset(
  form: LockerHardwareFormConfig,
  preset: LocksProfilePreset,
): LockerHardwareFormConfig {
  const next = cloneHardwareFormConfig(form);
  const presetLocks = buildLocksPreset(preset);
  next.locks = {
    ...next.locks,
    ...presetLocks,
    cell_count: next.locks.cell_count,
    port_selection: next.locks.port_selection,
    cell_mappings: next.locks.cell_mappings,
    per_cell_overrides: next.locks.per_cell_overrides,
  };
  return next;
}

export const hardwareConfigFieldMeta: Record<string, HardwareFieldMeta> = {
  version: {
    label: "Версия схемы",
    tooltip: "Номер версии формата hardware-config. Обычно его не меняют вручную без явного обновления схемы.",
    placeholder: "1",
    helperText: "Обычно остается равным 1.",
    whenToChange: "Меняйте только если backend или постамат требуют новую версию схемы.",
  },
  "locks.enabled": {
    label: "Замки включены",
    tooltip: "Включает работу контроллера замков. При выключении контур замков не должен использоваться.",
    whenToChange: "Отключайте только если контроллер временно отсутствует или выводится из эксплуатации.",
  },
  "locks.profile_name": {
    label: "Профиль замков",
    tooltip: "Человеко-читаемое имя аппаратного профиля замков. Помогает понять, под какой контроллер собрана конфигурация.",
    placeholder: "locker-vendor-a",
    whenToChange: "Меняйте при переходе на другой тип контроллера или новую ревизию профиля.",
  },
  "locks.driver": {
    label: "Драйвер замков",
    tooltip: "Какой семейство протокола использует контроллер замков. Именно драйвер определяет, как edge строит команды и разбирает ответы.",
    whenToChange: "Меняйте при переходе на другой тип контроллера.",
    options: LOCKS_DRIVER_OPTIONS,
  },
  "locks.controller_address": {
    label: "Адрес контроллера",
    tooltip: "Программный адрес платы замков на шине RS-485 или в протоколе контроллера. Для UPUS-SKB обычно совпадает с адресом, выставленным DIP-переключателями.",
    placeholder: "1",
    whenToChange: "Меняйте, если у контроллера изменен адрес на шине или используется другая плата.",
  },
  "locks.cell_count": {
    label: "Количество ячеек",
    tooltip: "Сколько ячеек ожидает контроллер замков. Неверное значение ломает адресацию ячеек и команды открытия.",
    placeholder: "24",
    whenToChange: "Меняйте только при другой физической конфигурации постамата.",
  },
  "locks.command_encoding": {
    label: "Формат команд",
    tooltip: "Как постамат кодирует команды на контроллер замков. Неверный вариант приведет к нераспознанным командам.",
    whenToChange: "Меняйте только если документация контроллера требует другой формат.",
    options: COMMAND_ENCODING_OPTIONS,
  },
  "locks.open_command_template": {
    label: "Шаблон команды открытия",
    tooltip: "Шаблон команды для открытия ячейки. Ошибка в шаблоне приводит к тому, что контроллер не откроет нужный канал.",
    placeholder: "OPEN {{cell.physical}}",
    whenToChange: "Меняйте при другой команде открытия у контроллера.",
  },
  "locks.state_command_template": {
    label: "Шаблон команды статуса",
    tooltip: "Команда, которой постамат запрашивает состояние замков. Если шаблон неверный, статусы дверей перестанут обновляться.",
    placeholder: "STATE {{cell.physical}}",
    whenToChange: "Заполняйте, когда контроллер поддерживает отдельный опрос статуса.",
  },
  "locks.activated_pin_regex": {
    label: "Регулярка активного пина",
    tooltip: "Регулярное выражение для извлечения номера активного выхода из ответа контроллера. Неверная маска ломает разбор ответа.",
    placeholder: "PIN\\[(\\d+)\\]",
    whenToChange: "Меняйте только если формат ответов контроллера отличается от текущего.",
  },
  "locks.button_state_regex": {
    label: "Регулярка состояния кнопки",
    tooltip: "Регулярное выражение для чтения состояния из ответа контроллера. Ошибка приводит к неверному определению opened/closed.",
    placeholder: "STATE:(OPEN|CLOSED|OPENING)",
    whenToChange: "Меняйте при другом формате ответов о состоянии.",
  },
  "locks.button_state_map[].raw_value": {
    label: "Сырое значение",
    tooltip: "Значение из ответа контроллера до нормализации. Пустое значение нельзя сохранить.",
    placeholder: "OPEN",
    whenToChange: "Добавляйте строки, если контроллер возвращает нестандартные обозначения состояний.",
  },
  "locks.button_state_map[].mapped_state": {
    label: "Нормализованное состояние",
    tooltip: "Во что преобразовать сырое значение. Неверное сопоставление даст ложный статус ячейки.",
    whenToChange: "Меняйте, когда настраиваете соответствие ответов контроллера внутренним состояниям.",
    options: BUTTON_STATE_OPTIONS,
  },
  "locks.open_success_patterns[]": {
    label: "Паттерн успешного открытия",
    tooltip: "Фрагмент ответа, по которому постамат понимает, что команда открытия сработала. Неверный паттерн даст ложную ошибку или ложный успех.",
    placeholder: "OPENED",
    whenToChange: "Заполняйте, если контроллер возвращает подтверждение открытия.",
  },
  "locks.open_error_patterns[]": {
    label: "Паттерн ошибки открытия",
    tooltip: "Фрагмент ответа, который считается ошибкой открытия. Неверный паттерн может скрыть аппаратную проблему.",
    placeholder: "ERROR",
    whenToChange: "Заполняйте, если контроллер сообщает ошибки текстом.",
  },
  "locks.port_selection.mode": {
    label: "Режим выбора порта",
    tooltip: [
      "Как постамат выбирает порт замков:",
      "",
      "Авто",
      "Берет порт из локальных настроек самого постамата, а не из полей ниже.",
      "",
      "Точный путь",
      "Использует поле «Точный путь порта», например /dev/ttyUSB0.",
      "",
      "Путь по ID",
      "Использует поле «Путь by-id», обычно это более стабильная привязка.",
      "",
      "По VID:PID",
      "Ищет устройство по USB-идентификатору из поля VID:PID.",
      "",
      "Если режим выбран неверно, связь с контроллером замков не поднимется.",
    ].join("\n"),
    whenToChange: "Если замки не подключаются в режиме «Авто», переключите режим и укажите явный источник порта.",
    options: PORT_SELECTION_MODE_OPTIONS,
  },
  "locks.port_selection.device_path": {
    label: "Точный путь порта",
    tooltip: "Полный путь к serial-устройству. Работает только в режиме exact/explicit.",
    placeholder: "/dev/ttyUSB0",
    whenToChange: "Заполняйте, если порт стабилен и известен заранее.",
  },
  "locks.port_selection.by_id_path": {
    label: "Путь by-id",
    tooltip: "Стабильный путь через /dev/serial/by-id. Обычно надежнее обычного ttyUSB0.",
    placeholder: "/dev/serial/by-id/usb-...",
    whenToChange: "Используйте, если на устройстве доступен стабильный by-id путь.",
  },
  "locks.port_selection.vid_pid": {
    label: "VID:PID",
    tooltip: "USB-идентификатор устройства в формате vendor:product. Неверный VID:PID приведет к выбору не того порта или к отсутствию найденного устройства.",
    placeholder: "1A86:7523",
    whenToChange: "Используйте, когда путь нестабилен, но VID:PID контроллера известен.",
  },
  "locks.serial.baud_rate": {
    label: "Скорость порта",
    tooltip: "Скорость обмена с контроллером замков. Неверная скорость обычно полностью ломает обмен данными.",
    placeholder: "9600",
    helperText: "Можно выбрать стандартную скорость или ввести нестандартную вручную.",
    whenToChange: "Меняйте только по документации контроллера.",
  },
  "locks.serial.data_bits": {
    label: "Биты данных",
    tooltip: "Количество битов данных в serial-кадре. Неверное значение приводит к порче читаемых данных.",
    placeholder: "8",
    whenToChange: "Меняйте только если аппаратный протокол требует другое значение.",
  },
  "locks.serial.parity": {
    label: "Parity",
    tooltip: "Режим контроля четности serial-порта. Неверное значение ломает чтение или запись кадров.",
    whenToChange: "Меняйте только по документации устройства.",
    options: PARITY_OPTIONS,
  },
  "locks.serial.stop_bits": {
    label: "Стоп-биты",
    tooltip: "Количество стоп-битов в serial-кадре. Неверная настройка приведет к ошибкам связи.",
    placeholder: "1",
    whenToChange: "Меняйте только если протокол контроллера требует 2 стоп-бита.",
  },
  "locks.serial.command_eol": {
    label: "Окончание команды",
    tooltip: "Какие символы добавлять в конце исходящей команды. Неверное окончание может сделать команду невидимой для контроллера.",
    placeholder: "\\r\\n",
    whenToChange: "Меняйте, если контроллер ожидает иное окончание строки.",
  },
  "locks.serial.frame_eol": {
    label: "Окончание кадра",
    tooltip: "Какие символы отделяют входящие кадры. Ошибка приведет к неверному разбору ответов.",
    placeholder: "\\r\\n",
    whenToChange: "Заполняйте, если ответы контроллера разделяются специальным окончанием.",
  },
  "locks.serial.read_timeout_ms": {
    label: "Таймаут чтения, мс",
    tooltip: "Сколько миллисекунд ждать ответ от контроллера. Слишком маленькое значение даст ложные таймауты, слишком большое замедлит реакции.",
    placeholder: "1000",
    whenToChange: "Меняйте при медленном ответе оборудования или нестабильной линии.",
  },
  "locks.cell_mappings[].cell_id": {
    label: "ID ячейки",
    tooltip: "Логический идентификатор ячейки в центре. В упрощенном режиме это фиксированный label и его не нужно менять вручную.",
    placeholder: "C01",
    whenToChange: "Обычно не меняется: ячейки задаются автоматически по количеству ячеек постамата.",
  },
  "locks.cell_mappings[].physical_output": {
    label: "Значение для команды",
    tooltip: "Номер физического канала контроллера для этой ячейки. Это значение постамат подставляет в шаблон команды открытия перед отправкой в serial.",
    placeholder: "1",
    helperText: "Это не отдельная serial-команда, а номер канала, который подставляется в {{cell.physical}}.",
    whenToChange: "Меняйте по монтажной схеме: неверное значение может открыть другую ячейку.",
  },
  "locks.per_cell_overrides[].cell_id": {
    label: "ID ячейки исключения",
    tooltip: "Какая ячейка получает индивидуальные настройки. Пустой ID нельзя сохранить.",
    placeholder: "C01",
    whenToChange: "Добавляйте это поле только для редких исключений, а не для всей матрицы.",
  },
  "locks.per_cell_overrides[].physical_output": {
    label: "Значение для команды исключения",
    tooltip: "Индивидуальное значение для команды у конкретной ячейки. Неверное значение откроет другой канал.",
    placeholder: "1",
    whenToChange: "Заполняйте, когда одна ячейка выбивается из общей схемы mapping.",
  },
  "locks.per_cell_overrides[].open_command_template": {
    label: "Индивидуальный шаблон открытия",
    tooltip: "Переопределяет команду открытия только для одной ячейки. Ошибка повлияет только на эту ячейку, но сделает ее неоткрываемой.",
    placeholder: "OPEN {{cell.physical}}",
    whenToChange: "Используйте только если одной ячейке нужен особый шаблон команды.",
  },
  "locks.per_cell_overrides[].state_command_template": {
    label: "Индивидуальный шаблон статуса",
    tooltip: "Переопределяет команду получения статуса только для одной ячейки. Неверное значение ломает чтение статуса этой ячейки.",
    placeholder: "STATE {{cell.physical}}",
    whenToChange: "Используйте только для аппаратных исключений по конкретной ячейке.",
  },
  "scanner.enabled": {
    label: "Сканер включен",
    tooltip: "Включает работу аппаратного сканера. Если выключить, постамат не должен читать события сканера.",
    whenToChange: "Отключайте только если сканер физически отсутствует или выведен из эксплуатации.",
  },
  "scanner.profile_name": {
    label: "Профиль сканера",
    tooltip: "Человеко-читаемое имя профиля сканера. Помогает отличать разные модели и шаблоны подключения.",
    placeholder: "scanner-usb-default",
    whenToChange: "Меняйте при замене модели сканера или профиля разбора.",
  },
  "scanner.parser_mode": {
    label: "Режим разбора",
    tooltip: "Как постамат разбирает входящий поток сканера. Неверный режим даст поломанный разбор кодов.",
    whenToChange: "Меняйте только если драйвер сканера требует другой режим.",
    options: SCANNER_PARSER_MODE_OPTIONS,
  },
  "scanner.default_role": {
    label: "Роль по умолчанию",
    tooltip: "Кому по умолчанию принадлежит отсканированный код, если роль не определилась автоматически.",
    whenToChange: "Меняйте, если сценарии на точке требуют другой роли по умолчанию.",
    options: SCANNER_ROLE_OPTIONS,
  },
  "scanner.default_type": {
    label: "Тип кода по умолчанию",
    tooltip: "Как интерпретировать код, если тип не определился автоматически. Ошибка приведет к неверной обработке скана.",
    whenToChange: "Меняйте, если на точке преобладает другой тип штрихкодов.",
    options: SCANNER_TYPE_OPTIONS,
  },
  "scanner.port_selection.mode": {
    label: "Режим выбора порта сканера",
    tooltip: [
      "Как постамат выбирает порт сканера:",
      "",
      "Авто",
      "Берет порт из локальных настроек самого постамата, а не из полей ниже.",
      "",
      "Точный путь",
      "Использует поле «Точный путь сканера», например /dev/ttyUSB0.",
      "",
      "Путь по ID",
      "Использует поле «Путь сканера by-id».",
      "",
      "По VID:PID",
      "Ищет устройство по USB-идентификатору из поля VID:PID.",
      "",
      "Если режим выбран неверно, сканер не подключится.",
    ].join("\n"),
    whenToChange: "Если сканер не подключается в режиме «Авто», переключите режим и укажите явный источник порта.",
    options: PORT_SELECTION_MODE_OPTIONS,
  },
  "scanner.port_selection.device_path": {
    label: "Точный путь сканера",
    tooltip: "Полный путь к устройству сканера. Работает только для режима explicit.",
    placeholder: "/dev/ttyUSB0",
    whenToChange: "Используйте, если путь стабилен и известен заранее.",
  },
  "scanner.port_selection.by_id_path": {
    label: "Путь сканера by-id",
    tooltip: "Стабильный путь к сканеру через /dev/serial/by-id.",
    placeholder: "/dev/serial/by-id/...",
    whenToChange: "Используйте для надежной привязки к конкретному USB-устройству.",
  },
  "scanner.port_selection.vid_pid": {
    label: "VID:PID сканера",
    tooltip: "USB-идентификатор сканера в формате vendor:product. Неверное значение не даст найти нужный сканер.",
    placeholder: "1A86:7523",
    whenToChange: "Используйте, если путь нестабилен, но VID:PID известен.",
  },
  "scanner.serial.baud_rate": {
    label: "Скорость порта сканера",
    tooltip: "Скорость serial-обмена со сканером. Неверное значение ломает чтение сканов.",
    placeholder: "9600",
    helperText: "Можно выбрать стандартное значение или ввести нестандартное вручную.",
    whenToChange: "Меняйте только по документации сканера.",
  },
  "scanner.serial.data_bits": {
    label: "Биты данных сканера",
    tooltip: "Количество битов данных в serial-кадре сканера.",
    placeholder: "8",
    whenToChange: "Меняйте только по документации сканера.",
  },
  "scanner.serial.parity": {
    label: "Parity сканера",
    tooltip: "Режим контроля четности для сканера. Неверное значение ломает обмен.",
    whenToChange: "Меняйте только по документации сканера.",
    options: PARITY_OPTIONS,
  },
  "scanner.serial.stop_bits": {
    label: "Стоп-биты сканера",
    tooltip: "Количество стоп-битов в serial-кадре сканера.",
    placeholder: "1",
    whenToChange: "Меняйте только если документация сканера требует другое значение.",
  },
  "scanner.serial.command_eol": {
    label: "Окончание команды сканера",
    tooltip: "Какие символы добавлять в конец команды сканеру. Обычно поле пустое, если сканер работает только на чтение.",
    placeholder: "\\r\\n",
    whenToChange: "Заполняйте только если сканеру отправляются команды конфигурации.",
  },
  "scanner.serial.frame_eol": {
    label: "Окончание кадра сканера",
    tooltip: "Какие символы отделяют завершенный скан. Неверное значение может склеить несколько кодов или обрезать их.",
    placeholder: "\\r\\n",
    whenToChange: "Меняйте, если сканер использует особое окончание строки.",
  },
  "scanner.serial.read_timeout_ms": {
    label: "Таймаут чтения сканера, мс",
    tooltip: "Сколько ждать символы от сканера перед завершением чтения кадра.",
    placeholder: "1000",
    whenToChange: "Меняйте при нестабильной линии или медленном потоке сканера.",
  },
  "audio.output_device": {
    label: "Аудиовыход киоска",
    tooltip: "Куда kiosk browser должен выводить голосовые подсказки: в HDMI монитор, analog codec или custom Pulse sink.",
    whenToChange: "Меняйте, если постамат подключен к другой акустике или если на точке появился отдельный аудиотракт.",
    options: HARDWARE_AUDIO_OUTPUT_OPTIONS,
    helperText: "Для новых постаматов по умолчанию используется HDMI.",
  },
  "audio.custom_pulse_sink": {
    label: "Custom Pulse sink",
    tooltip: "Явное имя Pulse sink для нестандартной акустики. Используется только при выборе Custom sink.",
    placeholder: "alsa_output.platform-hdmi.stereo-fallback",
    whenToChange: "Заполняйте только если стандартные пресеты HDMI / analog не подходят.",
  },
};

function asRecord(value: unknown): Record<string, unknown> | null {
  return value && typeof value === "object" && !Array.isArray(value) ? (value as Record<string, unknown>) : null;
}

function asString(value: unknown, fallback = ""): string {
  return typeof value === "string" ? value : fallback;
}

function asNumber(value: unknown, fallback: number): number {
  return typeof value === "number" && Number.isFinite(value) ? value : fallback;
}

function asOptionalNumber(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

function asBoolean(value: unknown, fallback: boolean): boolean {
  return typeof value === "boolean" ? value : fallback;
}

function normalizePortSelection(rawValue: unknown, fallback: HardwareFormPortSelection): HardwareFormPortSelection {
  const input = asRecord(rawValue) ?? {};
  return {
    mode: isPortSelectionMode(input.mode) ? input.mode : fallback.mode,
    device_path: asString(input.device_path, fallback.device_path),
    by_id_path: asString(input.by_id_path, fallback.by_id_path),
    vid_pid: asString(input.vid_pid, fallback.vid_pid),
  };
}

function normalizeSerial(rawValue: unknown, fallback: HardwareFormSerial): HardwareFormSerial {
  const input = asRecord(rawValue) ?? {};
  return {
    baud_rate: asNumber(input.baud_rate, fallback.baud_rate),
    data_bits: asNumber(input.data_bits, fallback.data_bits),
    parity: isLockerParity(input.parity) ? input.parity : fallback.parity,
    stop_bits: asNumber(input.stop_bits, fallback.stop_bits),
    command_eol: asString(input.command_eol, fallback.command_eol),
    frame_eol: asString(input.frame_eol, fallback.frame_eol),
    read_timeout_ms: asOptionalNumber(input.read_timeout_ms),
  };
}

function normalizeStringList(rawValue: unknown): HardwareStringListEntry[] {
  if (!Array.isArray(rawValue)) {
    return [];
  }
  return rawValue.map((item) => ({ value: typeof item === "string" ? item : "" }));
}

function normalizeButtonStateMap(rawValue: unknown): HardwareButtonStateMapEntry[] {
  if (Array.isArray(rawValue)) {
    return rawValue.map((item) => {
      const record = asRecord(item) ?? {};
      return {
        raw_value: asString(record.raw_value),
        mapped_state: isMappedButtonState(record.mapped_state) ? record.mapped_state : "closed",
      };
    });
  }
  const input = asRecord(rawValue) ?? {};
  return Object.entries(input).map(([rawValueKey, mappedState]) => ({
    raw_value: rawValueKey,
    mapped_state: isMappedButtonState(mappedState) ? mappedState : "closed",
  }));
}

function normalizeCellMappings(rawValue: unknown): HardwareCellMappingEntry[] {
  if (!Array.isArray(rawValue)) {
    return [];
  }
  return rawValue.map((item) => {
    const record = asRecord(item) ?? {};
    return {
      cell_id: asString(record.cell_id),
      physical_output: asOptionalNumber(record.physical_output),
    };
  });
}

export function toCanonicalHardwareCellId(cellNumber: number): string {
  const normalized = Math.max(1, Math.trunc(cellNumber));
  return `C${String(normalized).padStart(2, "0")}`;
}

export function parseHardwareCellNumber(cellId: string): number | null {
  const trimmed = cellId.trim().toUpperCase();
  if (trimmed.length === 0) {
    return null;
  }
  const normalized = trimmed.startsWith("C") ? trimmed.slice(1) : trimmed;
  const parsed = Number(normalized);
  if (!Number.isInteger(parsed) || parsed < 1) {
    return null;
  }
  return parsed;
}

export function formatHardwareDisplayCellId(cellId: string): string {
  const cellNumber = parseHardwareCellNumber(cellId);
  if (cellNumber === null) {
    return cellId.trim();
  }
  return `C${cellNumber}`;
}

export function buildFixedHardwareCellMappings(options: {
  cellCount: number;
  mappings: HardwareCellMappingEntry[];
}): {
  fixed: HardwareCellMappingEntry[];
  preserved: HardwareCellMappingEntry[];
} {
  const normalizedCellCount = Math.max(1, Math.trunc(options.cellCount));
  const outputByCell = new Map<number, number | null>();
  const preserved: HardwareCellMappingEntry[] = [];

  options.mappings.forEach((item) => {
    const cellNumber = parseHardwareCellNumber(item.cell_id);
    if (cellNumber === null || cellNumber > normalizedCellCount) {
      preserved.push({
        cell_id: item.cell_id,
        physical_output: item.physical_output,
      });
      return;
    }
    outputByCell.set(cellNumber, typeof item.physical_output === "number" ? item.physical_output : null);
  });

  const fixed: HardwareCellMappingEntry[] = [];
  for (let index = 1; index <= normalizedCellCount; index += 1) {
    fixed.push({
      cell_id: toCanonicalHardwareCellId(index),
      physical_output: outputByCell.get(index) ?? index,
    });
  }

  return { fixed, preserved };
}

function normalizeCellOverrides(rawValue: unknown): HardwareCellOverrideEntry[] {
  if (!Array.isArray(rawValue)) {
    return [];
  }
  return rawValue.map((item) => {
    const record = asRecord(item) ?? {};
    return {
      cell_id: asString(record.cell_id),
      physical_output: asOptionalNumber(record.physical_output),
      open_command_template: asString(record.open_command_template),
      state_command_template: asString(record.state_command_template),
    };
  });
}

export function cloneHardwareFormConfig(value: LockerHardwareFormConfig): LockerHardwareFormConfig {
  return JSON.parse(JSON.stringify(value)) as LockerHardwareFormConfig;
}

export function normalizeHardwareFormConfig(rawValue: unknown): LockerHardwareFormConfig {
  const template = cloneHardwareFormConfig(defaultLockerHardwareConfigTemplate);
  const input = asRecord(rawValue) ?? {};
  const inputLocks = asRecord(input.locks) ?? {};
  const inputScanner = asRecord(input.scanner) ?? {};
  const inputAudio = asRecord(input.audio) ?? {};

  return {
    version: asNumber(input.version, template.version),
    locks: {
      enabled: asBoolean(inputLocks.enabled, template.locks.enabled),
      profile_name: asString(inputLocks.profile_name),
      driver: isLocksDriver(inputLocks.driver) ? inputLocks.driver : template.locks.driver,
      controller_address: asNumber(inputLocks.controller_address, template.locks.controller_address),
      cell_count: asNumber(inputLocks.cell_count, template.locks.cell_count),
      command_encoding: isCommandEncoding(inputLocks.command_encoding)
        ? inputLocks.command_encoding
        : template.locks.command_encoding,
      open_command_template: asString(inputLocks.open_command_template, template.locks.open_command_template),
      state_command_template: asString(inputLocks.state_command_template),
      activated_pin_regex: asString(inputLocks.activated_pin_regex),
      button_state_regex: asString(inputLocks.button_state_regex),
      button_state_map: normalizeButtonStateMap(inputLocks.button_state_map),
      open_success_patterns: normalizeStringList(inputLocks.open_success_patterns),
      open_error_patterns: normalizeStringList(inputLocks.open_error_patterns),
      port_selection: normalizePortSelection(inputLocks.port_selection, template.locks.port_selection),
      serial: normalizeSerial(inputLocks.serial, template.locks.serial),
      cell_mappings: normalizeCellMappings(inputLocks.cell_mappings),
      per_cell_overrides: normalizeCellOverrides(inputLocks.per_cell_overrides),
    },
    scanner: {
      enabled: asBoolean(inputScanner.enabled, template.scanner.enabled),
      profile_name: asString(inputScanner.profile_name),
      parser_mode: isScannerParserMode(inputScanner.parser_mode) ? inputScanner.parser_mode : template.scanner.parser_mode,
      default_role: isScannerDefaultRole(inputScanner.default_role) ? inputScanner.default_role : template.scanner.default_role,
      default_type: isScannerDefaultType(inputScanner.default_type) ? inputScanner.default_type : template.scanner.default_type,
      port_selection: normalizePortSelection(inputScanner.port_selection, template.scanner.port_selection),
      serial: normalizeSerial(inputScanner.serial, template.scanner.serial),
    },
    audio: {
      output_device: isHardwareAudioOutputDevice(inputAudio.output_device) ? inputAudio.output_device : template.audio.output_device,
      custom_pulse_sink: asString(inputAudio.custom_pulse_sink),
    },
  };
}

function cleanupString(value: string): string {
  return value.trim();
}

function cleanupOptionalText(value: string): string | undefined {
  const normalized = cleanupString(value);
  return normalized.length > 0 ? normalized : undefined;
}

function serializePortSelection(port: HardwareFormPortSelection): Record<string, unknown> {
  const result: Record<string, unknown> = {
    mode: port.mode,
  };
  const devicePath = cleanupOptionalText(port.device_path);
  const byIdPath = cleanupOptionalText(port.by_id_path);
  const vidPid = cleanupOptionalText(port.vid_pid);
  if (devicePath) {
    result.device_path = devicePath;
  }
  if (byIdPath) {
    result.by_id_path = byIdPath;
  }
  if (vidPid) {
    result.vid_pid = vidPid;
  }
  return result;
}

function serializeSerial(serial: HardwareFormSerial): Record<string, unknown> {
  const result: Record<string, unknown> = {
    baud_rate: serial.baud_rate,
    data_bits: serial.data_bits,
    parity: serial.parity,
    stop_bits: serial.stop_bits,
  };
  const commandEol = cleanupOptionalText(serial.command_eol);
  const frameEol = cleanupOptionalText(serial.frame_eol);
  if (commandEol) {
    result.command_eol = commandEol;
  }
  if (frameEol) {
    result.frame_eol = frameEol;
  }
  if (typeof serial.read_timeout_ms === "number") {
    result.read_timeout_ms = serial.read_timeout_ms;
  }
  return result;
}

export function serializeHardwareFormConfig(form: LockerHardwareFormConfig): Record<string, unknown> {
  const locks: Record<string, unknown> = {
    enabled: form.locks.enabled,
    driver: form.locks.driver,
    controller_address: form.locks.controller_address,
    cell_count: form.locks.cell_count,
    port_selection: serializePortSelection(form.locks.port_selection),
    serial: serializeSerial(form.locks.serial),
    cell_mappings: form.locks.cell_mappings
      .map((item) => ({
        cell_id: cleanupString(item.cell_id),
        physical_output: item.physical_output,
      }))
      .filter((item) => item.cell_id.length > 0 || typeof item.physical_output === "number"),
    per_cell_overrides: form.locks.per_cell_overrides
      .map((item) => ({
        cell_id: cleanupString(item.cell_id),
        physical_output: item.physical_output,
        open_command_template: cleanupOptionalText(item.open_command_template),
        state_command_template: cleanupOptionalText(item.state_command_template),
      }))
      .filter(
        (item) =>
          item.cell_id.length > 0 ||
          typeof item.physical_output === "number" ||
          Boolean(item.open_command_template) ||
          Boolean(item.state_command_template),
      ),
  };

  const locksProfileName = cleanupOptionalText(form.locks.profile_name);
  const openCommandTemplate = cleanupOptionalText(form.locks.open_command_template);
  const stateCommandTemplate = cleanupOptionalText(form.locks.state_command_template);
  const activatedPinRegex = cleanupOptionalText(form.locks.activated_pin_regex);
  const buttonStateRegex = cleanupOptionalText(form.locks.button_state_regex);
  if (form.locks.driver === "sir_legacy" || openCommandTemplate) {
    locks.open_command_template = openCommandTemplate ?? form.locks.open_command_template;
  }
  if (form.locks.driver === "sir_legacy" || form.locks.command_encoding) {
    locks.command_encoding = form.locks.command_encoding;
  }
  if (locksProfileName) {
    locks.profile_name = locksProfileName;
  }
  if (stateCommandTemplate) {
    locks.state_command_template = stateCommandTemplate;
  }
  if (activatedPinRegex) {
    locks.activated_pin_regex = activatedPinRegex;
  }
  if (buttonStateRegex) {
    locks.button_state_regex = buttonStateRegex;
  }
  const buttonStateMapEntries = form.locks.button_state_map
    .map((item) => ({
      raw_value: cleanupString(item.raw_value),
      mapped_state: item.mapped_state,
    }))
    .filter((item) => item.raw_value.length > 0);
  if (buttonStateMapEntries.length > 0) {
    locks.button_state_map = Object.fromEntries(
      buttonStateMapEntries.map((item) => [item.raw_value, item.mapped_state]),
    );
  }
  const successPatterns = form.locks.open_success_patterns
    .map((item) => cleanupString(item.value))
    .filter((item) => item.length > 0);
  if (successPatterns.length > 0) {
    locks.open_success_patterns = successPatterns;
  }
  const errorPatterns = form.locks.open_error_patterns
    .map((item) => cleanupString(item.value))
    .filter((item) => item.length > 0);
  if (errorPatterns.length > 0) {
    locks.open_error_patterns = errorPatterns;
  }

  const scanner: Record<string, unknown> = {
    enabled: form.scanner.enabled,
    parser_mode: form.scanner.parser_mode,
    default_role: form.scanner.default_role,
    default_type: form.scanner.default_type,
    port_selection: serializePortSelection(form.scanner.port_selection),
    serial: serializeSerial(form.scanner.serial),
  };
  const scannerProfileName = cleanupOptionalText(form.scanner.profile_name);
  if (scannerProfileName) {
    scanner.profile_name = scannerProfileName;
  }

  const audio: Record<string, unknown> = {
    output_device: form.audio.output_device,
  };
  const customPulseSink = cleanupOptionalText(form.audio.custom_pulse_sink);
  if (form.audio.output_device === "custom_sink" && customPulseSink) {
    audio.custom_pulse_sink = customPulseSink;
  }

  return {
    version: form.version,
    locks,
    scanner,
    audio,
  };
}

function formatUnknownFieldJson(value: unknown): string {
  if (value === undefined) {
    return "null";
  }
  return JSON.stringify(value, null, 2);
}

type HardwareSchemaNode =
  | { kind: "primitive" }
  | { kind: "string_map" }
  | { kind: "string_list" }
  | { kind: "object"; fields: Record<string, HardwareSchemaNode> }
  | { kind: "array"; item: HardwareSchemaNode };

const HARDWARE_SCHEMA: HardwareSchemaNode = {
  kind: "object",
  fields: {
    version: { kind: "primitive" },
    locks: {
      kind: "object",
      fields: {
        enabled: { kind: "primitive" },
        profile_name: { kind: "primitive" },
        driver: { kind: "primitive" },
        controller_address: { kind: "primitive" },
        cell_count: { kind: "primitive" },
        command_encoding: { kind: "primitive" },
        open_command_template: { kind: "primitive" },
        state_command_template: { kind: "primitive" },
        activated_pin_regex: { kind: "primitive" },
        button_state_regex: { kind: "primitive" },
        button_state_map: { kind: "string_map" },
        open_success_patterns: { kind: "string_list" },
        open_error_patterns: { kind: "string_list" },
        port_selection: {
          kind: "object",
          fields: {
            mode: { kind: "primitive" },
            device_path: { kind: "primitive" },
            by_id_path: { kind: "primitive" },
            vid_pid: { kind: "primitive" },
          },
        },
        serial: {
          kind: "object",
          fields: {
            baud_rate: { kind: "primitive" },
            data_bits: { kind: "primitive" },
            parity: { kind: "primitive" },
            stop_bits: { kind: "primitive" },
            command_eol: { kind: "primitive" },
            frame_eol: { kind: "primitive" },
            read_timeout_ms: { kind: "primitive" },
          },
        },
        cell_mappings: {
          kind: "array",
          item: {
            kind: "object",
            fields: {
              cell_id: { kind: "primitive" },
              physical_output: { kind: "primitive" },
            },
          },
        },
        per_cell_overrides: {
          kind: "array",
          item: {
            kind: "object",
            fields: {
              cell_id: { kind: "primitive" },
              physical_output: { kind: "primitive" },
              open_command_template: { kind: "primitive" },
              state_command_template: { kind: "primitive" },
            },
          },
        },
      },
    },
    scanner: {
      kind: "object",
      fields: {
        enabled: { kind: "primitive" },
        profile_name: { kind: "primitive" },
        parser_mode: { kind: "primitive" },
        default_role: { kind: "primitive" },
        default_type: { kind: "primitive" },
        port_selection: {
          kind: "object",
          fields: {
            mode: { kind: "primitive" },
            device_path: { kind: "primitive" },
            by_id_path: { kind: "primitive" },
            vid_pid: { kind: "primitive" },
          },
        },
        serial: {
          kind: "object",
          fields: {
            baud_rate: { kind: "primitive" },
            data_bits: { kind: "primitive" },
            parity: { kind: "primitive" },
            stop_bits: { kind: "primitive" },
            command_eol: { kind: "primitive" },
            frame_eol: { kind: "primitive" },
            read_timeout_ms: { kind: "primitive" },
          },
        },
      },
    },
    audio: {
      kind: "object",
      fields: {
        output_device: { kind: "primitive" },
        custom_pulse_sink: { kind: "primitive" },
      },
    },
  },
};

function collectHardwareUnknownFields(
  node: HardwareSchemaNode,
  value: unknown,
  path: string,
  entries: HardwareUnknownFieldEntry[],
): void {
  if (value === undefined) {
    return;
  }

  switch (node.kind) {
    case "primitive":
      return;
    case "string_map":
      if (Array.isArray(value)) {
        // Поддерживаем legacy-форму [{ raw_value, mapped_state }] как источник данных.
        return;
      }
      if (!isPlainObject(value)) {
        entries.push({ path, raw_json: formatUnknownFieldJson(value) });
      }
      return;
    case "string_list":
      if (!Array.isArray(value)) {
        entries.push({ path, raw_json: formatUnknownFieldJson(value) });
      }
      return;
    case "array":
      if (!Array.isArray(value)) {
        entries.push({ path, raw_json: formatUnknownFieldJson(value) });
        return;
      }
      value.forEach((item, index) => {
        collectHardwareUnknownFields(node.item, item, `${path}[${index}]`, entries);
      });
      return;
    case "object":
      if (!isPlainObject(value)) {
        entries.push({ path, raw_json: formatUnknownFieldJson(value) });
        return;
      }
      Object.entries(value).forEach(([key, nestedValue]) => {
        const nestedNode = node.fields[key];
        if (!nestedNode) {
          entries.push({ path: `${path}.${key}`, raw_json: formatUnknownFieldJson(nestedValue) });
          return;
        }
        collectHardwareUnknownFields(nestedNode, nestedValue, `${path}.${key}`, entries);
      });
      return;
  }
}

type HardwarePathToken = string | number;

function parseHardwarePath(path: string): HardwarePathToken[] {
  if (!path.startsWith("$")) {
    return [];
  }
  const tokens: HardwarePathToken[] = [];
  const matcher = /\.([A-Za-z0-9_]+)|\[(\d+)\]/g;
  let match: RegExpExecArray | null = matcher.exec(path);
  while (match) {
    if (match[1]) {
      tokens.push(match[1]);
    } else if (match[2]) {
      tokens.push(Number(match[2]));
    }
    match = matcher.exec(path);
  }
  return tokens;
}

function setHardwarePathValue(target: unknown, tokens: HardwarePathToken[], value: unknown): unknown {
  if (tokens.length === 0) {
    return value;
  }

  const [head, ...rest] = tokens;
  if (head === undefined) {
    return value;
  }
  if (typeof head === "number") {
    const next = Array.isArray(target) ? [...target] : [];
    next[head] = setHardwarePathValue(next[head], rest, value);
    return next;
  }

  const next = isPlainObject(target) ? { ...target } : {};
  next[head] = setHardwarePathValue(next[head], rest, value);
  return next;
}

export function extractHardwareUnknownFields(rawValue: unknown): HardwareUnknownFieldEntry[] {
  const entries: HardwareUnknownFieldEntry[] = [];
  collectHardwareUnknownFields(HARDWARE_SCHEMA, rawValue, "$", entries);
  return entries.sort((left, right) => left.path.localeCompare(right.path));
}

export function buildHardwareConfigPayload(
  form: LockerHardwareFormConfig,
  unknownFields: HardwareUnknownFieldEntry[],
): HardwarePayloadBuildResult {
  let payload: unknown = serializeHardwareFormConfig(form);
  const issues: HardwareValidationIssue[] = [];

  for (const entry of unknownFields) {
    const trimmedJson = entry.raw_json.trim();
    if (trimmedJson.length === 0) {
      issues.push({
        field: entry.path,
        message: "Укажите корректное JSON-значение или удалите неподдержанное поле.",
      });
      continue;
    }

    try {
      const parsedValue = JSON.parse(trimmedJson);
      payload = setHardwarePathValue(payload, parseHardwarePath(entry.path), parsedValue);
    } catch {
      issues.push({
        field: entry.path,
        message: "Значение должно быть корректным JSON.",
      });
    }
  }

  if (issues.length > 0 || !isPlainObject(payload)) {
    return {
      payload: null,
      issues,
    };
  }

  return {
    payload,
    issues: [],
  };
}

export function stableHardwareConfigString(value: unknown): string {
  return JSON.stringify(value ?? {});
}

export function prettyHardwareConfig(value: unknown): string {
  return JSON.stringify(value ?? {}, null, 2);
}

export function safeParseHardwareJsonDraft(text: string): HardwareJsonDraftParseResult {
  const trimmed = text.trim();
  if (trimmed.length === 0) {
    return {
      ok: false,
      error: "Raw JSON черновик пустой. Вставьте корректный JSON-объект.",
    };
  }

  try {
    const parsed = JSON.parse(trimmed);
    if (!isPlainObject(parsed)) {
      return {
        ok: false,
        error: "Корневой элемент JSON должен быть объектом вида { ... }.",
      };
    }
    return {
      ok: true,
      value: parsed,
    };
  } catch {
    return {
      ok: false,
      error: "Не удалось разобрать JSON. Проверьте синтаксис черновика.",
    };
  }
}

function sanitizeHardwareFilenamePart(value: string): string {
  return value
    .trim()
    .replace(/[^A-Za-z0-9._-]+/g, "_")
    .replace(/_+/g, "_")
    .replace(/^_+|_+$/g, "");
}

function formatHardwareDraftFilenameDate(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  const hours = String(date.getHours()).padStart(2, "0");
  const minutes = String(date.getMinutes()).padStart(2, "0");
  const seconds = String(date.getSeconds()).padStart(2, "0");
  return `${year}-${month}-${day}_${hours}-${minutes}-${seconds}`;
}

export function buildHardwareDraftExportFilename(options: HardwareDraftExportFilenameOptions): string {
  const lockerRef = sanitizeHardwareFilenamePart(options.lockerRef) || "locker";
  const version = Number.isFinite(options.version) && options.version > 0 ? Math.trunc(options.version) : 1;
  const datePart = formatHardwareDraftFilenameDate(options.date);
  return `${lockerRef}_v${version}_черновик_${datePart}.json`;
}

export function buildHardwareAppliedBackupExportFilename(options: HardwareAppliedBackupExportFilenameOptions): string {
  const lockerRef = sanitizeHardwareFilenamePart(options.lockerRef) || "locker";
  const revision = sanitizeHardwareFilenamePart(options.revision ?? "") || "no-revision";
  const datePart = formatHardwareDraftFilenameDate(options.date);
  return `${lockerRef}_${revision}_текущая-конфигурация-постамата_${datePart}.json`;
}

function pushRequiredIssue(
  issues: HardwareValidationIssue[],
  field: string,
  value: string,
  message: string,
): void {
  if (cleanupString(value).length === 0) {
    issues.push({ field, message });
  }
}

function pushNumberRangeIssue(
  issues: HardwareValidationIssue[],
  field: string,
  value: number | null,
  label: string,
  min: number,
  max: number,
): void {
  if (typeof value !== "number" || !Number.isFinite(value)) {
    issues.push({ field, message: `${label} должно быть числом.` });
    return;
  }
  if (value < min || value > max) {
    issues.push({ field, message: `${label} должно быть в диапазоне ${min}-${max}.` });
  }
}

export function validateHardwareForm(form: LockerHardwareFormConfig): HardwareValidationIssue[] {
  const issues: HardwareValidationIssue[] = [];
  pushNumberRangeIssue(issues, "version", form.version, "Версия схемы", 1, 1000);
  pushNumberRangeIssue(issues, "locks.controller_address", form.locks.controller_address, "Адрес контроллера", 1, 255);
  pushNumberRangeIssue(issues, "locks.cell_count", form.locks.cell_count, "Количество ячеек", 1, 512);
  if (form.locks.driver === "sir_legacy") {
    pushRequiredIssue(
      issues,
      "locks.open_command_template",
      form.locks.open_command_template,
      "Укажите шаблон команды открытия для замков.",
    );
  }
  pushNumberRangeIssue(issues, "locks.serial.baud_rate", form.locks.serial.baud_rate, "Скорость порта замков", 1, 921600);
  pushNumberRangeIssue(issues, "scanner.serial.baud_rate", form.scanner.serial.baud_rate, "Скорость порта сканера", 1, 921600);
  pushNumberRangeIssue(issues, "locks.serial.data_bits", form.locks.serial.data_bits, "Биты данных замков", 5, 8);
  pushNumberRangeIssue(issues, "scanner.serial.data_bits", form.scanner.serial.data_bits, "Биты данных сканера", 5, 8);
  pushNumberRangeIssue(issues, "locks.serial.stop_bits", form.locks.serial.stop_bits, "Стоп-биты замков", 1, 2);
  pushNumberRangeIssue(issues, "scanner.serial.stop_bits", form.scanner.serial.stop_bits, "Стоп-биты сканера", 1, 2);
  if (form.audio.output_device === "custom_sink") {
    pushRequiredIssue(
      issues,
      "audio.custom_pulse_sink",
      form.audio.custom_pulse_sink,
      "Укажите Pulse sink для режима Custom sink.",
    );
  }

  if (typeof form.locks.serial.read_timeout_ms === "number") {
    pushNumberRangeIssue(
      issues,
      "locks.serial.read_timeout_ms",
      form.locks.serial.read_timeout_ms,
      "Таймаут чтения замков",
      0,
      600000,
    );
  }
  if (typeof form.scanner.serial.read_timeout_ms === "number") {
    pushNumberRangeIssue(
      issues,
      "scanner.serial.read_timeout_ms",
      form.scanner.serial.read_timeout_ms,
      "Таймаут чтения сканера",
      0,
      600000,
    );
  }

  validatePortSelection(issues, "locks.port_selection", "замков", form.locks.port_selection);
  validatePortSelection(issues, "scanner.port_selection", "сканера", form.scanner.port_selection);

  form.locks.button_state_map.forEach((entry, index) => {
    if (cleanupString(entry.raw_value).length === 0) {
      issues.push({
        field: `locks.button_state_map[${index}].raw_value`,
        message: "Укажите сырое значение в button_state_map.",
      });
    }
  });

  form.locks.cell_mappings.forEach((item, index) => {
    if (cleanupString(item.cell_id).length === 0) {
      issues.push({
        field: `locks.cell_mappings[${index}].cell_id`,
        message: "Укажите ID ячейки в mappings.",
      });
    }
    if (typeof item.physical_output !== "number" || !Number.isFinite(item.physical_output)) {
      issues.push({
        field: `locks.cell_mappings[${index}].physical_output`,
        message: "Укажите физический выход для mapping.",
      });
    }
  });

  form.locks.per_cell_overrides.forEach((item, index) => {
    if (cleanupString(item.cell_id).length === 0) {
      issues.push({
        field: `locks.per_cell_overrides[${index}].cell_id`,
        message: "Укажите ID ячейки в per-cell override.",
      });
    }
    if (typeof item.physical_output === "number" && (item.physical_output < 1 || item.physical_output > 4096)) {
      issues.push({
        field: `locks.per_cell_overrides[${index}].physical_output`,
        message: "Физический выход override должен быть в диапазоне 1-4096.",
      });
    }
  });

  return issues;
}

function validatePortSelection(
  issues: HardwareValidationIssue[],
  fieldPrefix: string,
  label: string,
  selection: HardwareFormPortSelection,
): void {
  if (selection.mode === "explicit") {
    pushRequiredIssue(
      issues,
      `${fieldPrefix}.device_path`,
      selection.device_path,
      `Укажите точный путь порта для ${label}.`,
    );
  }
  if (selection.mode === "by_id") {
    pushRequiredIssue(
      issues,
      `${fieldPrefix}.by_id_path`,
      selection.by_id_path,
      `Укажите by-id путь для ${label}.`,
    );
  }
  if (selection.mode === "by_vid_pid") {
    pushRequiredIssue(
      issues,
      `${fieldPrefix}.vid_pid`,
      selection.vid_pid,
      `Укажите VID:PID для ${label}.`,
    );
  }
}

export function mapHardwarePathToField(path: string): string {
  const normalized = path.replace(/^\$\./, "").replace(/\.(\d+)(?=\.|$)/g, "[$1]");
  const knownArrayField = normalized
    .replace(/locks\.button_state_map\[\d+\]\.raw_value/, "locks.button_state_map[].raw_value")
    .replace(/locks\.button_state_map\[\d+\]\.mapped_state/, "locks.button_state_map[].mapped_state")
    .replace(/locks\.open_success_patterns\[\d+\]/, "locks.open_success_patterns[]")
    .replace(/locks\.open_error_patterns\[\d+\]/, "locks.open_error_patterns[]")
    .replace(/locks\.cell_mappings\[\d+\]\.cell_id/, "locks.cell_mappings[].cell_id")
    .replace(/locks\.cell_mappings\[\d+\]\.physical_output/, "locks.cell_mappings[].physical_output")
    .replace(/locks\.per_cell_overrides\[\d+\]\.cell_id/, "locks.per_cell_overrides[].cell_id")
    .replace(/locks\.per_cell_overrides\[\d+\]\.physical_output/, "locks.per_cell_overrides[].physical_output")
    .replace(/locks\.per_cell_overrides\[\d+\]\.open_command_template/, "locks.per_cell_overrides[].open_command_template")
    .replace(/locks\.per_cell_overrides\[\d+\]\.state_command_template/, "locks.per_cell_overrides[].state_command_template");
  return knownArrayField;
}

export function formatHardwareValidationIssue(path: string, message: string): string {
  const field = mapHardwarePathToField(path);
  const meta = hardwareConfigFieldMeta[field];
  if (!meta) {
    return path ? `${path}: ${message}` : message;
  }
  return `${meta.label}: ${message}`;
}

export function formatHardwarePathLabel(path: string): string {
  const field = mapHardwarePathToField(path);
  return hardwareConfigFieldMeta[field]?.label ?? path;
}

export type HardwareConfigDiffItem = {
  path: string;
  before: unknown;
  after: unknown;
};

export function diffHardwareConfigValues(base: unknown, target: unknown, path = "$"): HardwareConfigDiffItem[] {
  if (Object.is(base, target)) {
    return [];
  }
  if (Array.isArray(base) || Array.isArray(target)) {
    const baseArray = Array.isArray(base) ? base : [];
    const targetArray = Array.isArray(target) ? target : [];
    const items: HardwareConfigDiffItem[] = [];
    const maxLength = Math.max(baseArray.length, targetArray.length);
    for (let index = 0; index < maxLength; index += 1) {
      items.push(...diffHardwareConfigValues(baseArray[index], targetArray[index], `${path}[${index}]`));
    }
    return items;
  }
  if (isPlainObject(base) || isPlainObject(target)) {
    const baseObject = isPlainObject(base) ? base : {};
    const targetObject = isPlainObject(target) ? target : {};
    const keys = new Set([...Object.keys(baseObject), ...Object.keys(targetObject)]);
    return Array.from(keys)
      .sort()
      .flatMap((key) => diffHardwareConfigValues(baseObject[key], targetObject[key], `${path}.${key}`));
  }
  return [{ path, before: base, after: target }];
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

export function resolveHardwareDraftStatus(options: {
  hasUnsavedChanges: boolean;
  applyStatus?: string | null;
}): HardwareDraftStatus {
  if (options.hasUnsavedChanges) {
    return "dirty";
  }
  if (options.applyStatus === "failed") {
    return "failed";
  }
  if (options.applyStatus === "applied") {
    return "applied";
  }
  return "draft";
}

export function hardwareDraftStatusLabel(status: HardwareDraftStatus): string {
  switch (status) {
    case "dirty":
      return "Есть изменения";
    case "applied":
      return "Отправлено";
    case "failed":
      return "Ошибка отправки";
    case "draft":
    default:
      return "Сохранено";
  }
}

export function isStandardBaudRate(value: number): boolean {
  return STANDARD_BAUD_RATES.includes(value as (typeof STANDARD_BAUD_RATES)[number]);
}

export function isPortSelectionMode(value: unknown): value is PortSelectionMode {
  return value === "auto" || value === "explicit" || value === "by_id" || value === "by_vid_pid";
}

export function isLockerParity(value: unknown): value is LockerParity {
  return value === "none" || value === "even" || value === "odd" || value === "space";
}

export function isLocksDriver(value: unknown): value is LocksDriver {
  return value === "sir_legacy" || value === "upus_skb_v3";
}

export function isCommandEncoding(value: unknown): value is CommandEncoding {
  return value === "ascii_template" || value === "hex_bytes";
}

export function isScannerParserMode(value: unknown): value is ScannerParserMode {
  return value === "line";
}

export function isScannerDefaultRole(value: unknown): value is ScannerDefaultRole {
  return value === "auto" || value === "buyer" || value === "courier" || value === "engineer";
}

export function isScannerDefaultType(value: unknown): value is ScannerDefaultType {
  return value === "raw" || value === "qr" || value === "barcode";
}

export function isHardwareAudioOutputDevice(value: unknown): value is HardwareAudioOutputDevice {
  return value === "auto" || value === "hdmi" || value === "analog_speaker" || value === "analog_headphones" || value === "custom_sink";
}

export function isMappedButtonState(value: unknown): value is MappedButtonState {
  return value === "closed" || value === "opened" || value === "opening";
}
