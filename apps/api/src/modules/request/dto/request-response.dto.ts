import { ApiProperty } from '@nestjs/swagger';

/** Proceso participante materializado de una Request (design §1.2). */
export class RequestParticipantResponseDto {
  @ApiProperty({ type: String, format: 'uuid', description: 'Identificador del participante.' })
  id!: string;

  @ApiProperty({ type: String, format: 'uuid', description: 'Proceso participante.' })
  processId!: string;
}

/**
 * Contrato HTTP de una Request (design §3.4). Separado del modelo Prisma.
 * `currentTriageDecision` refleja el unico Triage (1:1 efectivo); `currentScore`
 * y `priorityLabel` reflejan SIEMPRE la ultima PriorityEvaluation.
 */
export class RequestResponseDto {
  @ApiProperty({ type: String, format: 'uuid', description: 'Identificador unico.' })
  id!: string;

  @ApiProperty({
    type: String,
    example: 'PRY-0012',
    description:
      'ID visible de la solicitud (solo lectura, inmutable, nunca se reutiliza; las solicitudes eliminadas conservan su número).',
  })
  code!: string;

  @ApiProperty({ type: String, description: 'Titulo de la solicitud.' })
  title!: string;

  @ApiProperty({ type: String, format: 'date-time', description: 'Fecha de registro.' })
  registeredAt!: Date;

  @ApiProperty({ type: String, nullable: true, description: 'Area solicitante.' })
  requesterArea!: string | null;

  @ApiProperty({
    type: String,
    format: 'uuid',
    nullable: true,
    description: 'Solicitante del maestro (null en solicitudes históricas).',
  })
  requesterId!: string | null;

  @ApiProperty({ type: String, nullable: true, description: 'Nombre del solicitante.' })
  requesterName!: string | null;
  @ApiProperty({
    type: Boolean,
    description:
      'El solicitante del maestro tiene correo registrado (el correo no se expone aquí). Falso si no hay solicitante del maestro.',
  })
  requesterHasEmail!: boolean;

  @ApiProperty({ type: String, nullable: true, description: 'Dueno funcional.' })
  functionalOwner!: string | null;

  @ApiProperty({ type: String, format: 'date-time', nullable: true, description: 'Fecha objetivo.' })
  targetDate!: Date | null;

  @ApiProperty({ type: String, nullable: true, description: 'Ficha/enlace de referencia.' })
  referenceUrl!: string | null;

  @ApiProperty({ type: String, nullable: true, description: 'Resultado esperado.' })
  expectedResult!: string | null;

  @ApiProperty({
    type: String,
    format: 'uuid',
    nullable: true,
    description:
      'Proceso principal o null. Se determina en el triage: la solicitud se registra sin proceso.',
  })
  mainProcessId!: string | null;

  @ApiProperty({
    type: String,
    nullable: true,
    example: 'BI',
    description: 'Código del proceso principal (null si aún no tiene proceso).',
  })
  mainProcessCode!: string | null;

  @ApiProperty({
    type: String,
    nullable: true,
    description: 'Nombre del proceso principal (null si aún no tiene proceso).',
  })
  mainProcessName!: string | null;

  @ApiProperty({
    type: String,
    format: 'uuid',
    nullable: true,
    description: 'Activo al que pertenece la solicitud (P1) o null.',
  })
  assetId!: string | null;

  @ApiProperty({
    type: String,
    nullable: true,
    description: 'Nombre del activo al que pertenece la solicitud (null si no tiene).',
  })
  assetName!: string | null;

  @ApiProperty({
    type: String,
    format: 'uuid',
    nullable: true,
    description:
      'Usuario que registró la solicitud (para que el creador identifique lo suyo aunque aún no tenga proceso).',
  })
  createdByUserId!: string | null;

  @ApiProperty({ type: String, description: 'Estado operativo (read-only, derivado).' })
  operationalState!: string;

  @ApiProperty({
    type: String,
    format: 'date-time',
    nullable: true,
    description: 'Compromiso inicial (se conserva en edicion).',
  })
  initialCommitmentDate!: Date | null;

  @ApiProperty({ type: String, nullable: true, description: 'Justificacion del ultimo cambio.' })
  changeJustification!: string | null;

  @ApiProperty({
    type: String,
    nullable: true,
    description: 'Decision del triage vigente (CONTINUAR/DEVOLVER/RECHAZAR) o null.',
  })
  currentTriageDecision!: string | null;

  @ApiProperty({
    type: String,
    nullable: true,
    description:
      'Motivo de la decision de triage vigente cuando fue DEVOLVER o RECHAZAR; null en otro caso. Es lo unico del triage que ve el solicitante: nunca incluye notas ni dependencias internas.',
  })
  currentTriageReason!: string | null;

  @ApiProperty({
    type: String,
    format: 'date-time',
    nullable: true,
    description: 'Fecha de la decision de triage vigente o null si aun no hay triage.',
  })
  currentTriageDecidedAt!: Date | null;

  @ApiProperty({
    type: Number,
    nullable: true,
    description: 'Score de la ultima evaluacion de prioridad (0-100) o null.',
  })
  currentScore!: number | null;

  @ApiProperty({
    type: String,
    nullable: true,
    description: 'Etiqueta de umbral derivada del score vigente o null.',
  })
  priorityLabel!: string | null;

  @ApiProperty({
    type: [RequestParticipantResponseDto],
    description: 'Procesos participantes (incluye el principal, BR-001).',
  })
  participants!: RequestParticipantResponseDto[];

  @ApiProperty({ type: String, format: 'date-time', description: 'Fecha de creacion.' })
  createdAt!: Date;

  @ApiProperty({ type: String, format: 'date-time', description: 'Fecha de ultima actualizacion.' })
  updatedAt!: Date;
}
