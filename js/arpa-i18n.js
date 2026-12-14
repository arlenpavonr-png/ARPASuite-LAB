/**
 * ARPA Suite – UI internationalization (ES / EN)
 */
(function (global) {
  'use strict';

  var STORAGE_KEY = 'arpa_lang';
  var currentLang = 'es';
  var defaultsCaptured = false;
  var brandDefaultsCaptured = false;
  var brandDefaults = {};
  var I18N_ES = {};

  var I18N_EN = {
    'license_gate.title': 'ARPA Suite',
    'license_gate.subtitle': 'Enter your license code to activate the platform.',
    'license_gate.label_code': 'License code',
    'license_gate.placeholder_code': 'Your license code',
    'license_gate.btn_verify': 'Verify',
    'license_gate.btn_verifying': 'Verifying…',
    'license_gate.loading': 'Activating your 7-day trial…',
    'license_gate.validating': 'Verifying license…',
    'license_gate.expired_title': 'Your 7-day trial has ended.',
    'license_gate.expired_sub': 'Choose a plan to keep using ARPA Suite. You will receive your code by email after purchase.',
    'license_gate.btn_pro': 'Buy your plan',
    'license_gate.btn_comprar': 'Buy ARPA Suite',
    'license_gate.btn_pyme': 'Buy PYME plan',
    'license_gate.btn_whatsapp': 'Questions? Message us on WhatsApp',
    'license_gate.have_code': 'Already have a Technician, PYME or White Label code?',
    'license_gate.enter_code': 'Enter it here',
    'license_gate.retry_trial': 'Retry automatic activation',
    'license_gate.btn_continue_trial': 'Continue with free trial',
    'license_gate.error_required': 'Enter your license code.',
    'license_gate.error_invalid': 'Invalid license code.',
    'license_gate.error_network': 'Could not verify license. Check your connection and try again.',
    'license_gate.error_trial': 'Could not activate trial. Enter your code or retry.',

    'trial_capture.title': 'Welcome to ARPA Suite',
    'trial_capture.title_achievement': 'Keep going with ARPA Suite!',
    'trial_capture.subtitle_achievement': 'Complete the form in under a minute. We will remind you on WhatsApp before your free trial ends.',
    'trial_capture.subtitle_backup': 'Leave a WhatsApp contact so we can remind you before your trial ends and help if you need it.',
    'trial_capture.title_after_save': 'Your {doc} was saved!',
    'trial_capture.subtitle_after_save': 'To support you during the trial, confirm your name, trade, and a WhatsApp contact number.',
    'trial_capture.doc_formato': 'Service Form',
    'trial_capture.doc_cotizacion': 'Quote',
    'trial_capture.label_name': 'Full name',
    'trial_capture.label_oficio': 'Main trade',
    'trial_capture.oficio_placeholder': 'Select your main trade…',
    'trial_capture.label_phone': 'WhatsApp (with country code)',
    'trial_capture.placeholder_name': 'E.g. John Smith',
    'trial_capture.placeholder_phone': 'E.g. +52 55 1234 5678',
    'trial_capture.btn_start': 'Continue to the app',
    'trial_capture.btn_submit': 'Save and continue',
    'trial_capture.btn_submit_modal': 'Send details',
    'trial_capture.error_name': 'Enter your name.',
    'trial_capture.error_oficio': 'Select your trade.',
    'trial_capture.error_phone': 'Enter a valid WhatsApp number with country code.',

    'onboarding.title': 'Welcome to ARPA Suite',
    'onboarding.subtitle_rubro': 'What is your main line of business?',
    'onboarding.rubro.automatizacion': 'Automation',
    'onboarding.rubro.aire_acondicionado': 'Air Conditioning',
    'onboarding.rubro.electricidad': 'Electrical',
    'onboarding.rubro.otro': 'Other',
    'onboarding.demo.title': 'BFT, Accessmatic, Elite & NAS Catalog',
    'onboarding.demo.text': 'Would you like to preload the base catalog?',
    'onboarding.demo.btn_skip': 'Skip, start empty',
    'onboarding.demo.btn_yes': 'Yes, load catalog',
    'onboarding.otro.title': 'How ARPA Suite works',
    'onboarding.otro.text_intro': "You'll fill out this form on-site, from your phone.",
    'onboarding.otro.item1': '📋 Fill in the service details — takes 2 minutes',
    'onboarding.otro.item2': '📄 Generate the professional PDF instantly',
    'onboarding.otro.item3': '💬 Share it on WhatsApp or save it — free for the first 7 days',
    'onboarding.otro.btn_continue': 'Got it, let\'s start →',

    'header.validation_badge': 'Arpa Suite',
    'header.validation_badge_ready': 'Arpa Suite · Ready',
    'header.lang.aria': 'Language',
    'header.settings.title': 'Company settings',
    'header.settings.aria': 'Company settings',
    'header.doc_type.formato': 'Service Form',
    'header.doc_type.cotizacion': '💰 Quote',
    'header.doc_type.catalogo': '📦 My Catalog',
    'header.doc_type.cuenta_cobro': '🧾 Invoice',
    'header.doc_type.historial': '📋 Service History',
    'header.number_label': 'No.',
    'header.btn_new_number': '+ NEW No.',
    'header.placeholder.formato_number': '0001',
    'header.placeholder.cot_number': 'COT-001',
    'header.placeholder.cc_number': 'CC-001',
    'header.title.tap_new_number': 'Tap to generate new number',

    'menu.aria': 'Main menu',
    'menu.formato': 'Form',
    'menu.cotizacion': 'Quote',
    'menu.catalogo': 'Catalog',
    'menu.historial': 'History',
    'menu.cuenta_cobro': 'Invoice',
    'menu.configuracion': 'Settings',
    'menu.fab_add.aria': 'Add',

    'formato.section.tipo_servicio': 'Service Type',
    'formato.tipo.instalacion': '⚙️ Installation',
    'formato.tipo.mantenimiento': '🔧 Maintenance',
    'formato.tipo.reparacion': '🛠 Repair',
    'formato.section.datos_cliente': 'Client Details',
    'formato.label.nombre_empresa': 'Name / Company',
    'formato.placeholder.nombre_empresa': 'Full name or company name',
    'formato.label.nit_cedula': 'Tax ID / ID Number',
    'formato.placeholder.nit_cedula': '000.000.000-0',
    'formato.label.telefono': 'Phone',
    'formato.placeholder.telefono': 'Contact number',
    'formato.label.direccion_instalacion': 'Installation address',
    'formato.placeholder.direccion': 'Street, avenue, neighborhood...',
    'formato.label.ciudad': 'City',
    'formato.placeholder.ciudad': 'Medellín',
    'formato.label.fecha': 'Date',
    'formato.section.tecnico': 'Responsible Technician',
    'formato.label.tecnico': 'Technician',
    'formato.placeholder.tecnico': 'Technician name',
    'formato.label.auxiliar': 'Assistant (if applicable)',
    'formato.placeholder.auxiliar': 'Assistant name',
    'formato.section.tipo_puerta': 'Door / Motor Type',
    'formato.puerta.corrediza': 'Sliding',
    'formato.puerta.batiente_1': 'Single swing',
    'formato.puerta.batiente_2': 'Double swing',
    'formato.puerta.levadiza': 'Lift',
    'formato.puerta.seccional': 'Sectional',
    'formato.puerta.barrera': 'Vehicle barrier',
    'formato.puerta.techo_corredizo': 'Skylight',
    'formato.puerta.cortina_enrollable': 'Roller shutter',
    'formato.puerta.otra': 'Other',
    'formato.placeholder.tipo_otra': 'Specify...',
    'formato.titulo.electricidad': 'Electrical Work Type',
    'formato.titulo.metalmecanica': 'Metalwork Type',
    'formato.titulo.solar': 'Solar System Type',
    'formato.titulo.refrigeracion': 'Equipment Type',
    'formato.titulo.cctv': 'Security System Type',
    'formato.titulo.plomeria': 'Plumbing Work Type',
    'formato.titulo.construccion': 'Construction Work Type',
    'formato.titulo.otro': 'Work Type',
    'formato.otro.instalacion': 'Installation',
    'formato.otro.mantenimiento': 'Maintenance',
    'formato.otro.reparacion': 'Repair',
    'formato.otro.revision': 'Inspection / diagnosis',
    'formato.construccion.drywall': 'Drywall walls',
    'formato.construccion.cielo': 'Drywall ceiling',
    'formato.construccion.fibrocemento': 'Cement board',
    'formato.construccion.pintura': 'Painting & finishes',
    'formato.construccion.impermeabilizacion': 'Waterproofing',
    'formato.construccion.pisos': 'Flooring & tiling',
    'formato.construccion.resanes': 'Patching & repairs',
    'formato.titulo.gas': 'Gas Work Type',
    'formato.titulo.plagas': 'Service Type',
    'formato.titulo.linea_blanca': 'Appliance Type',
    'formato.electricidad.residencial': 'Residential installation',
    'formato.electricidad.comercial': 'Commercial/industrial',
    'formato.electricidad.tablero': 'Electrical panel',
    'formato.electricidad.acometida': 'Service entrance',
    'formato.electricidad.iluminacion': 'Lighting',
    'formato.electricidad.tomas': 'Outlets and circuits',
    'formato.electricidad.tierra': 'Grounding',
    'formato.metalmecanica.puerta': 'Metal door/gate',
    'formato.metalmecanica.reja': 'Grille/enclosure',
    'formato.metalmecanica.escalera': 'Stair/railing',
    'formato.metalmecanica.estructura': 'Metal structure',
    'formato.metalmecanica.soldadura': 'Welding/repair',
    'formato.metalmecanica.cortina': 'Roller shutter',
    'formato.metalmecanica.ballesta': 'Folding security grille',
    'formato.metalmecanica.chapas': 'Locks',
    'formato.solar.panel': 'Solar panel',
    'formato.solar.inversor': 'Inverter',
    'formato.solar.baterias': 'Batteries',
    'formato.solar.estructura': 'Structure/mounting',
    'formato.solar.cableado': 'DC/AC wiring',
    'formato.solar.mantenimiento': 'Maintenance/cleaning',
    'formato.refrigeracion.nevera': 'Refrigerator/freezer',
    'formato.refrigeracion.split': 'Split AC',
    'formato.refrigeracion.central': 'Central AC',
    'formato.refrigeracion.cuarto_frio': 'Cold room',
    'formato.refrigeracion.comercial': 'Commercial refrigeration',
    'formato.gas.interna': 'Internal installation',
    'formato.gas.domestico': 'Gas appliance',
    'formato.gas.revision': 'Regulatory inspection',
    'formato.gas.fuga': 'Leak repair',
    'formato.gas.calentador': 'Water heater',
    'formato.cctv.analogas': 'Analog cameras',
    'formato.cctv.ip': 'IP cameras',
    'formato.cctv.dvr': 'DVR/NVR',
    'formato.cctv.alarma': 'Alarm',
    'formato.cctv.acceso': 'Access control',
    'formato.cctv.videoportero': 'Video intercom',
    'formato.plomeria.hidraulica': 'Water supply network',
    'formato.plomeria.sanitaria': 'Drainage network',
    'formato.plomeria.fuga': 'Leak/repair',
    'formato.plomeria.calentador': 'Water heater',
    'formato.plomeria.griferia': 'Fixtures/sanitaryware',
    'formato.plomeria.bomba': 'Pump/pressure',
    'formato.plagas.desinsectacion': 'Insect control',
    'formato.plagas.desratizacion': 'Rodent control',
    'formato.plagas.desinfeccion': 'Disinfection',
    'formato.plagas.fumigacion': 'General fumigation',
    'formato.plagas.preventivo': 'Preventive control',
    'formato.linea_blanca.lavadora': 'Washing machine',
    'formato.linea_blanca.nevera': 'Refrigerator',
    'formato.linea_blanca.estufa': 'Stove/oven',
    'formato.linea_blanca.secadora': 'Dryer',
    'formato.linea_blanca.lavavajillas': 'Dishwasher',
    'formato.section.medidas': 'Opening Dimensions',
    'formato.label.ancho_a': 'Width A (m)',
    'formato.label.alto_h': 'Height H (m)',
    'formato.label.md': 'MD (m)',
    'formato.label.mi': 'MI (m)',
    'formato.placeholder.dimension': '0.00',
    'formato.label.peso': 'Approx. weight (kg)',
    'formato.placeholder.peso': 'kg',
    'formato.label.material_puerta': 'Door material',
    'formato.placeholder.material_puerta': 'Iron, aluminum...',
    'formato.section.equipo': 'Installed Equipment',
    'formato.label.marca': 'Brand',
    'formato.label.marca_motor': 'Motor brand',
    'formato.placeholder.marca': 'E.g.: Samsung, LG...',
    'formato.select.seleccionar': 'Select...',
    'formato.select.otra_marca': 'Other',
    'formato.label.referencia_modelo': 'Reference / Model',
    'formato.select.seleccionar_referencia': 'Select reference...',
    'formato.placeholder.referencia_manual': 'E.g.: ARES 1500',
    'formato.placeholder.ref.metalmecanica': 'E.g.: Gate 3x2.5m',
    'formato.placeholder.ref.refrigeracion': 'E.g.: Midea 12,000 BTU',
    'formato.placeholder.ref.cctv': 'E.g.: Hikvision DS-2CD2043G2',
    'formato.placeholder.ref.solar': 'E.g.: JA Solar 450W',
    'formato.placeholder.ref.linea_blanca': 'E.g.: Samsung washer 18kg',
    'formato.label.serie_codigo': 'Serial / Code',
    'formato.placeholder.serie': 'Serial number',
    'formato.label.voltaje': 'Voltage',
    'formato.label.accesorios': 'Included accessories',
    'formato.accesorio.control_remoto': 'Remote control',
    'formato.accesorio.teclado': 'Numeric keypad',
    'formato.accesorio.fotocelda': 'Photocell',
    'formato.accesorio.sensor_apertura': 'Opening sensor',
    'formato.accesorio.bateria': 'Backup battery',
    'formato.accesorio.cierre_automatico': 'Auto close',
    'formato.accesorio.tarjeta_lector': 'Card / reader',
    'formato.section.materiales': 'Materials Used',
    'formato.mat.header.descripcion': 'Material / Description',
    'formato.mat.header.unidad': 'Unit',
    'formato.mat.header.cant': 'Qty.',
    'formato.mat.placeholder.ej1': 'E.g.: 1/2" conduit pipe',
    'formato.mat.placeholder.ej2': 'E.g.: 40x20 rectangular tube',
    'formato.mat.placeholder.ej3': 'E.g.: #12 sheathed cable',
    'formato.mat.placeholder.ej4': 'E.g.: Screws and anchors',
    'formato.mat.placeholder.ml': 'lm',
    'formato.mat.placeholder.cero': '0',
    'formato.mat.placeholder.und': 'unit',
    'formato.mat.placeholder.otro': 'Other material...',
    'formato.section.fotos': 'Photo Record',
    'formato.foto.badge_antes': 'Before',
    'formato.foto.label_antes': 'Before Photo',
    'formato.foto.btn_galeria': '🖼 Gallery / Camera',
    'formato.foto.badge_despues': 'After',
    'formato.foto.label_despues': 'After Photo',
    'formato.section.observaciones': 'Notes and Recommendations',
    'formato.placeholder.obs1': 'Note 1...',
    'formato.placeholder.obs2': 'Note 2...',
    'formato.placeholder.obs3': 'Note 3...',
    'formato.placeholder.obs4': 'Note 4...',
    'formato.nota.label': 'Note:',
    'formato.nota.body': 'The client must provide an electrical outlet (110V–220V) with ground for installation, including wiring and conduit for sensors if required.',
    'formato.section.garantia': 'Warranty Terms',
    'formato.garantia.header_static': 'Warranty Terms',
    'formato.garantia.header': 'Warranty – {company}',
    'formato.garantia.tiempo.label': 'Warranty period:',
    'formato.garantia.tiempo.body': 'Labor warranty is 1 year from the service date. Equipment has a 2-year warranty against manufacturing defects.',
    'formato.garantia.mantenimiento.label': 'Preventive maintenance:',
    'formato.garantia.mantenimiento.body': 'We recommend maintenance every 6 months with our technical team. This extends equipment life, prevents failures, and maintains optimal operating conditions.',
    'formato.garantia.exclusiones.label': 'Warranty exclusions:',
    'formato.garantia.exclusiones.body_static': 'The warranty does not apply to damage from external causes, electrical surges, or unauthorized personnel intervention.',
    'formato.garantia.exclusiones.body': '<strong>Warranty exclusions:</strong> The warranty does not apply to damage caused by electrical surges, overvoltage, lightning, or other external causes. It also does not apply when the equipment has been serviced by <strong>personnel not authorized by {company}</strong>.',
    'formato.section.video': 'Delivery Video',
    'formato.video.label': 'Delivery Video Link (Google Drive/YouTube) - Optional',
    'formato.video.placeholder': 'https://drive.google.com/... or https://youtube.com/...',
    'formato.section.firmas': 'Acceptance and Signatures',
    'formato.firma.cliente': 'Client Signature',
    'formato.firma.tecnico': 'Technician Signature',
    'formato.firma.tecnico_named': 'Technician Signature – {name}',
    'formato.firma.btn_borrar': 'Clear',
    'formato.firma.aria_cliente': 'Client signature canvas',
    'formato.firma.aria_tecnico': 'Technician signature canvas',
    'formato.firma.placeholder.nombre': 'Full name',
    'formato.firma.placeholder.doc': 'ID / Tax ID',
    'formato.firma.placeholder.tecnico': 'Technician name',
    'formato.firma.placeholder.id_tecnico': 'Technician ID',
    'formato.video_qr.title': 'Equipment delivery video',
    'formato.video_qr.aria': 'Delivery video QR code',
    'formato.video_qr.hint': 'Scan the code to watch the equipment delivery video',
    'formato.verification': 'Document issued by <strong id="brand-verification-company">{company}</strong> through <strong>Arpa Suite</strong>.',
    'formato.section.datos_bancarios': 'Bank Details',

    'cot.section.datos_cliente': 'Client Details',
    'cot.label.correo': 'Email',
    'cot.placeholder.correo': 'email@example.com',
    'cot.label.valida_hasta': 'Valid until',
    'cot.section.cobros': 'Charges',
    'cot.btn_agregar_item': '+ Add additional item',
    'cot.section.buscar': 'Search and Add Products',
    'cot.label.producto': 'Product',
    'cot.placeholder.buscar': '🔍 Search by name or code...',
    'cot.label.cant': 'Qty.',
    'cot.hint.catalogo': 'Go to My Catalog to add your products',
    'cot.section.productos': 'Quoted Products and Services',
    'cot.table.codigo': 'Code',
    'cot.table.descripcion': 'Description',
    'cot.table.cant': 'Qty.',
    'cot.table.pvp_unit': 'Unit Price',
    'cot.table.total': 'Total',
    'cot.table.empty': 'Add products, services, or additional items',
    'cot.section.resumen': 'Quote Summary',
    'cot.iva.toggle': 'Include VAT 19%',
    'tax.label.iva': 'IVA',
    'tax.label.igv': 'IGV',
    'tax.label.sales_tax': 'Sales tax',
    'cot.total.subtotal': 'Subtotal',
    'cot.total.iva': 'VAT (19%)',
    'cot.total.grand': 'TOTAL',
    'cot.section.datos_bancarios': 'Bank Details',
    'cot.section.observaciones': 'Notes',
    'cot.placeholder.obs': 'Additional specifications, notes for the client...',
    'cot.section.aprobacion': 'Approval',
    'cot.firma.aprobado_cliente': 'Approved by (Client)',
    'cot.firma.elaborado': 'Prepared by',
    'cot.firma.elaborado_named': 'Prepared by – {name}',
    'cot.firma.aria_cliente': 'Client quote signature',
    'cot.firma.aria_elaborado': 'Prepared-by quote signature',
    'cot.nota_legal': '<strong>Note:</strong> Quote valid for <strong>15 calendar days</strong>. Prices in {moneda_nombre} ({moneda_codigo}).',

    'cat.section.categorias': 'Categories',
    'cat.section.productos': 'Products',
    'cat.intro': 'Your products are grouped by category. Quote will use this catalog when items are loaded.',
    'cat.placeholder.buscar': '🔍 Search by name or reference…',
    'cat.btn.importar': '📥 Import Excel/CSV',
    'cat.btn.pegar_lista': '📋 Paste list',
    'cat.btn.cargar_accessmatic': '📦 Load Accessmatic',
    'cat.btn.cargar_elite': '📦 Load Elite',
    'cat.btn.cargar_bft_nas': '📦 Load BFT + NAS',
    'cat.btn.cargar_ppa': '📦 Load PPA',
    'cat.empty': 'No products yet.<br>Tap <strong>+</strong> to add the first one.',
    'cat.oficio.intro': 'Editable starter catalog. Adjust prices and products for your business.',
    'cat.btn.agregar_producto': '+ Add product',
    'cat.btn.cargar_catalogo_base': '📦 Load starter catalog',
    'cat.cat_empty': 'Create your categories first. E.g.: Motors, Parts, Services, Materials…',

    'oficio.automatismos': 'Gate Automation',
    'oficio.electricidad': 'Electrical',
    'oficio.gas': 'Gas',
    'oficio.refrigeracion': 'Refrigeration & Air Conditioning',
    'oficio.cctv': 'CCTV / Electronic Security',
    'oficio.plomeria': 'Plumbing',
    'oficio.metalmecanica': 'Metalwork & Welding',
    'oficio.plagas': 'Pest Control / Fumigation',
    'oficio.linea_blanca': 'White Goods / Appliances',
    'oficio.solar': 'Solar Energy',
    'oficio.construccion': 'Construction & Finishes',
    'oficio.otro': 'Other trade',

    'settings.section.oficios': 'Your main trade',
    'settings.oficios.hint': 'Choose your line of business. Only one trade can be active (Founder license excepted). Each trade includes an editable starter catalog in My Catalog.',

    'cc.section.datos_documento': 'Document Details',
    'cc.placeholder.ciudad': 'City',
    'cc.label.fecha_emision': 'Issue date',
    'cc.label.fecha_vencimiento': 'Due date',
    'cc.section.cobrador': 'Collector',
    'cc.cobrador.hint': 'Data from Company Settings.',
    'cc.cobrador.tecnico_dueno': 'Technician / Owner',
    'cc.cobrador.cedula_nit': 'Personal ID / Tax ID',
    'cc.cobrador.empresa': 'Company',
    'cc.cobrador.nit_empresa': 'Company Tax ID',
    'cc.cobrador.telefono': 'Phone',
    'cc.cobrador.direccion': 'Address',
    'cc.section.cliente': 'Client',
    'cc.placeholder.cliente_nombre': 'Client name',
    'cc.label.nit_cc': 'Tax ID / ID No.',
    'cc.placeholder.direccion_cliente': 'Client address',
    'cc.section.servicios': 'Services',
    'cc.table.descripcion': 'Description',
    'cc.table.valor_unitario': 'Unit value',
    'cc.btn.agregar_servicio': '+ Add service',
    'cc.section.totales': 'Totals',
    'cc.retencion.toggle': 'Withholding tax',
    'cc.retencion.pct_label': '% Withholding',
    'cc.total.retencion': 'Withholding',
    'cc.total.grand': 'TOTAL DUE',
    'cc.section.datos_pago': 'Payment Details',
    'cc.label.banco': 'Bank',
    'cc.placeholder.banco': 'E.g. Bancolombia, Nequi…',
    'cc.label.tipo_cuenta': 'Account type',
    'cc.cuenta.ahorros': 'Savings',
    'cc.cuenta.corriente': 'Checking',
    'cc.cuenta.clabe': 'CLABE',
    'cc.label.numero_cuenta': 'Account number',
    'cc.label.titular': 'Account holder',
    'cc.placeholder.titular': 'Account holder name',
    'cc.label.nit_titular': 'Holder Tax ID / ID',
    'cc.placeholder.doc_titular': 'Holder document',
    'cc.section.observaciones': 'Notes',
    'cc.placeholder.obs': 'Additional notes for the client...',
    'cc.section.firmas': 'Signatures',
    'cc.firma.cobrador': 'Collector',
    'cc.firma.cliente': 'Client',
    'cc.firma.label': 'Signature',
    'cc.btn.limpiar': '🗑 Clear',
    'cc.btn.whatsapp': '💬 WhatsApp',
    'cc.btn.pdf': '📄 Generate PDF',

    'hist.section.title': 'Service History',
    'hist.intro': 'Records saved when exporting PDF from the Service Form. Maximum 200 services.',
    'hist.empty': 'No services in history yet.<br>Save a form as PDF to record the first service.',
    'hist.btn.export_csv': 'Export History CSV',

    'pdf.btn.guardar_formato': '📄 Save as PDF',
    'pdf.btn.whatsapp_formato': '📲 Send via WhatsApp',
    'pdf.btn.guardar_cot': '📄 Save as PDF',
    'pdf.btn.whatsapp_cot': '📲 Send via WhatsApp',

    'footer.aria': 'Footer',
    'footer.global.rights': 'All rights reserved.',

    'import.title': 'Import preview',
    'import.table.nombre': 'Name',
    'import.table.ref': 'Ref.',
    'import.table.precio': 'Price',
    'import.table.unidad': 'Unit',
    'import.table.marca': 'Brand',
    'import.table.categoria': 'Category',
    'import.table.estado': 'Status',
    'import.btn.cancel': 'Cancel',
    'import.btn.add': 'Add to existing',
    'import.btn.replace': 'Replace catalog',

    'cat_modal.title.new': 'New category',
    'cat_modal.label.nombre': 'Category name',
    'cat_modal.placeholder.nombre': 'E.g. Motors, Parts, Services…',

    'prod_modal.title.new': 'New product',
    'prod_modal.label.nombre': 'Name',
    'prod_modal.placeholder.nombre': 'Product or service name',
    'prod_modal.label.referencia': 'Reference',
    'prod_modal.placeholder.referencia': 'Unique code or reference',
    'prod_modal.label.precio': 'Unit price',
    'prod_modal.label.unidad': 'Unit',
    'prod_modal.unidad.unidad': 'Unit',
    'prod_modal.unidad.metro': 'Meter',
    'prod_modal.unidad.m2': 'Square meter',
    'prod_modal.unidad.kg': 'Kilogram',
    'prod_modal.unidad.galon': 'Gallon',
    'prod_modal.unidad.libra': 'Pound',
    'prod_modal.unidad.hora': 'Hour',
    'prod_modal.unidad.servicio': 'Service',
    'prod_modal.label.marca_optional': 'Brand (optional)',
    'prod_modal.placeholder.marca': 'Product brand',
    'prod_modal.label.categoria': 'Category',

    'common.btn.cancel': 'Cancel',
    'common.btn.save': 'Save',

    'settings.title': '⚙️ Company Settings',
    'settings.close.aria': 'Close',
    'settings.label.company': 'Company Name',
    'settings.placeholder.company': 'Your company name',
    'settings.label.nit': 'Tax ID',
    'settings.label.address': 'Address',
    'settings.placeholder.address': 'Business address',
    'settings.label.city_optional': 'City (optional)',
    'settings.label.phone': 'Phone',
    'settings.placeholder.phone': 'Contact phone',
    'settings.label.website_optional': 'Website (optional)',
    'settings.placeholder.website': 'https://your-company.com',
    'settings.section.bank': 'Bank Details',
    'settings.section.license': 'License',
    'settings.license.plan': 'Plan',
    'settings.license.code': 'Code (last 6)',
    'settings.license.expiry': 'Expires',
    'settings.license.no_expiry': 'No expiration',
    'settings.license.change': 'Change license',
    'settings.license.confirm_change': 'Change the license code? Company data, catalog, history and numbering will be kept.',
    'license_gate.subtitle_enter_code': 'Enter your license code',
    'trial.banner.days_left': 'Free trial: {days} days left',
    'alert.numeracion.sin_licencia': 'No active license. Check Settings → License.',
    'settings.label.bank': 'Bank',
    'settings.placeholder.bank': 'Bank name',
    'settings.label.account_type': 'Account type',
    'settings.label.account_number': 'Account number',
    'settings.placeholder.account_number': 'Account number',
    'settings.label.account_holder_optional': 'Account holder (optional)',
    'settings.label.holder_doc_optional': 'Holder Tax ID / ID (optional)',
    'settings.label.technician_optional': 'Technician name (optional)',
    'settings.placeholder.technician': 'Responsible technician name',
    'settings.label.technician_doc_optional': 'Technician ID / Tax ID (optional)',
    'settings.label.technician_code': 'Technician initials or code',
    'settings.placeholder.technician_code': 'PJ',
    'settings.technician_code.hint': 'PYME plan: required. Prefixes your documents (e.g. PJ-001). Other plans: optional.',
    'settings.label.warranty_terms': 'Warranty terms',
    'settings.label.client_requirements': 'Client requirements',
    'settings.hint.legal_docs': 'If left empty, the standard text is used (it follows the app language). Your own text is used as-is on Quote and Service Form.',
    'settings.label.logo': 'Your company logo',
    'settings.logo.hint': 'Upload your logo (PNG, JPG or WebP). If none is uploaded, the official ARPA Suite logo will be used.',
    'settings.section.price_list': 'Price List',
    'settings.price_list.hint': 'Base values for recurring services. Applied in Quote (editable before PDF).',
    'settings.btn.cancel': 'Cancel',
    'settings.btn.save': 'Save',

    'alert.cotizacion.pdf_descargado_wa': 'The quote PDF was downloaded. Attach it in the WhatsApp chat that will open next.',
    'alert.pdf.no_generado_manual': 'The PDF could not be generated. Attach it manually from your gallery or recent files.',
    'alert.pdf.jspdf_no_cargo': 'jsPDF could not load. Reload the app and try again.',
    'alert.pdf.adjuntar_manual': 'Attach the PDF manually from your gallery or recent files.',
    'alert.cuenta_cobro.pdf_no_generado': 'The PDF could not be generated. Your form data was kept; please try again.',
    'alert.historial.registro_no_encontrado': 'Record not found.',
    'alert.historial.documento_restaurado': 'Document restored. Review the data and generate the PDF.',
    'confirm.historial.eliminar_registro': 'Delete this record from the history?',
    'alert.historial.no_hay_registros': 'No records to export.',
    'confirm.catalogo.eliminar_producto': 'Delete "{label}" from the catalog?',
    'alert.catalogo.no_eliminar_categoria': 'Cannot delete: there are {count} product(s) in this category.',
    'confirm.catalogo.eliminar_categoria': 'Delete the category "{name}"?',
    'alert.catalogo.formato_no_soportado': 'Unsupported format. Use .xlsx, .xls or .csv',
    'alert.catalogo.sin_productos_encontrados': 'No products found. Make sure the first row has these columns: Name, Reference, Price, Unit, Brand, Category.',
    'alert.catalogo.error_leer_archivo': 'Error reading the file: {detail}',
    'alert.catalogo.formato_invalido': 'invalid format',
    'confirm.catalogo.reemplazar': 'Replace this trade\'s catalog with these {count} products?',
    'confirm.catalogo.agregar': 'Add these {count} products to the existing ones for this trade?',
    'alert.catalogo.reemplazado': 'Catalog replaced: {count} products imported.',
    'alert.catalogo.agregados': '{count} products added.',
    'alert.catalogo.omitidos': '{count} skipped due to duplicate reference.',
    'alert.numeracion.configure_iniciales_pyme': 'On the PYME plan, set the technician initials in Settings.',
    'alert.oficios.sin_catalogo_base': 'No base catalog available for this trade.',
    'alert.oficios.catalogo_base_cargado': 'Base catalog loaded: {count} product(s) added in {label}.',
    'alert.oficios.catalogo_ya_cargado': 'The base catalog for {label} was already loaded ({total} products). No duplicates were added.',
    'confirm.oficios.cambiar_oficio': 'You are about to change from {from} to {to}. This will remove {from}\'s products from your catalog (items you added manually in other categories are not affected). Continue?',
    'alert.catalogo.no_guardado': 'The catalog could not be saved. Try again.',
    'alert.catalogo.marca_cargado': '{marca} catalog loaded: {count} products.',
    'alert.catalogo.modulo_no_disponible': 'The brand catalog module is not available.',

    'alert.brand.logo_no_guardado_quota': 'The logo could not be saved. Try a smaller image or a different format.',
    'alert.brand.config_no_guardada': 'The settings could not be saved. If you uploaded a logo, try a smaller image.',
    'alert.brand.imagen_invalida': 'Select a valid image (PNG, JPG or WebP).',
    'alert.brand.imagen_muy_grande': 'The image is too large. Maximum ~15 MB.',
    'alert.brand.imagen_no_procesada': 'The image could not be processed. Try a different photo.',
    'alert.brand.imagen_no_leida': 'The image could not be read.',
    'alert.brand.campos_obligatorios': 'Fill in all required fields marked with *.',
    'alert.brand.pyme_codigo_requerido': 'On the PYME plan you must enter the technician initials or code (e.g. PJ).',
    'alert.brand.codigo_tecnico_formato': 'Use 2 to 4 letters or numbers for the technician code.',
    'alert.numeracion.pyme_codigo_y_guardar': 'On the PYME plan, enter the technician initials or code (e.g. PJ) and save the settings.',
    'alert.catalogo.nombre_obligatorio': 'Name is required.',
    'alert.catalogo.referencia_obligatoria': 'Reference is required.',
    'alert.catalogo.precio_invalido': 'Enter a valid unit price.',
    'alert.catalogo.categoria_invalida': 'Select a valid category.',
    'alert.catalogo.referencia_duplicada': 'A product with that reference already exists.',
    'alert.catalogo.categoria_nombre_obligatorio': 'Category name is required.',
    'alert.catalogo.categoria_duplicada': 'A category with that name already exists.',
    'ui.catalogo.editar_producto': 'Edit product',
    'ui.catalogo.nuevo_producto': 'New product',
    'ui.catalogo.editar_categoria': 'Edit category',
    'ui.catalogo.nueva_categoria': 'New category',
    'ui.catalogo.crear_primera_categoria': '+ Create first category',
    'ui.catalogo.nueva_categoria_btn': '+ New category',
    'ui.catalogo.sin_resultados_busqueda': 'No results for this search.',
    'aria.catalogo.editar': 'Edit',
    'aria.catalogo.eliminar': 'Delete',
    'aria.catalogo.editar_categoria': 'Edit category',
    'aria.catalogo.eliminar_categoria': 'Delete category',
    'ui.historial.cliente': 'Client',
    'ui.historial.concepto': 'Concept',
    'ui.historial.ciudad': 'City',
    'ui.historial.fecha': 'Date',
    'ui.historial.total': 'Total',
    'ui.historial.eliminar': 'Delete',
    'aria.historial.eliminar_registro': 'Delete record',
    'ui.historial.ver_documento': 'View document',
    'ui.historial.sin_descripcion': 'No description',
    'ui.cotizacion.sin_resultados': 'No results',
    'ui.cotizacion.tabla_vacia': 'Add products or invoice items',
    'alert.firma.falta_firma_cliente': 'The customer signature is missing to generate the document.',
    'onboarding.demo.titulo': 'Accessmatic, BFT, Elite and NAS Catalog',
    'onboarding.demo.pregunta': 'Do you want to preload {count} products?',

    'brand.banco.configurar': 'Set up your bank details in Settings ⚙️',
    'brand.banco.completar': 'Complete the bank name and account number in Settings ⚙️',
    'brand.banco.linea': 'Payment details: {bank} · {tipo} Account · No. {numero}',
    'cobros.vacio': 'No charge items. Use + to add one.',
    'cobros.descripcion': 'Description',
    'cobros.descripcion_placeholder': 'Item description',
    'cobros.valor_cop': 'Value ({moneda})',
    'cobros.quitar': 'Remove',
    'cobros.item_generico': 'Charge item',
    'pricing.default.instalacion': 'Installation',
    'pricing.default.visita_tecnica': 'Technical Visit',
    'pricing.default.mantenimiento': 'Preventive Maintenance',
    'pricing.default.reparacion': 'Repair',
    'pricing.default.mano_obra': 'Labor (hour)',
    'brand.footer.global': 'Generated with ARPA Suite · Try it free at arpatechnologyglobal.com · © 2026',
    'brand.company_name.placeholder': 'YOUR COMPANY NAME',
    'brand.company_contact.placeholder': 'Set up your company in <strong>⚙️ Settings</strong> to personalize this document.',
    'brand.screen_footer.placeholder': 'Set up your company details in ⚙️ Settings',
    'settings.section.currency': 'Currency',
    'settings.label.country': 'Country',
    'settings.label.country_hint': 'Automatically sets currency and tax for your documents',
    'settings.label.currency': 'Currency for your documents',
    'settings.label.doc_lang': 'Language of the PDF for your customer',
    'settings.label.doc_lang_hint': 'Estimates, work orders and invoices are generated in this language. The app stays in your language.',
    'currency.cop': '🇨🇴 COP — Colombian peso',
    'currency.usd': '🇺🇸 USD — US dollar',
    'currency.mxn': '🇲🇽 MXN — Mexican peso',
    'currency.pen': '🇵🇪 PEN — Peruvian sol',
    'currency.clp': '🇨🇱 CLP — Chilean peso',
    'currency.name.cop': 'Colombian pesos',
    'currency.name.usd': 'US dollars',
    'currency.name.mxn': 'Mexican pesos',
    'currency.name.pen': 'Peruvian soles',
    'currency.name.clp': 'Chilean pesos',
    'cat.aviso.precios_convertidos': 'Reference prices converted from Colombia. Review them before quoting.'
  };

  // ── Idioma del documento para el cliente ──────────────────────────────────
  // Ajuste independiente del idioma de la app: el técnico trabaja en español y el
  // PDF (y el mensaje de WhatsApp) que recibe el cliente puede salir en inglés.
  // Por defecto 'es' = exactamente el comportamiento de siempre.
  var DOC_LANG_KEY = 'arpa_doc_lang';

  // Términos del documento para un cliente en EE. UU. Tienen prioridad sobre I18N_EN
  // solo mientras se arma el PDF en inglés (la interfaz en inglés no cambia).
  var PDF_EN = {
    'formato.section.datos_cliente': 'Customer Information',
    'cot.section.datos_cliente': 'Customer Information',
    'formato.label.nit_cedula': 'Tax ID',
    'formato.label.direccion_instalacion': 'Service address',
    'formato.section.tecnico': 'Technician',
    'formato.firma.cliente': 'Customer signature',
    'formato.firma.tecnico': 'Technician signature',
    'formato.firma.tecnico_named': 'Technician signature – {name}',
    'formato.nota.body': 'The customer must provide an electrical outlet (110V–220V) with ground for installation, including wiring and conduit for sensors if required.',
    'cot.section.productos': 'Products and Services',
    'cot.section.resumen': 'Estimate Summary',
    'cot.firma.aprobado_cliente': 'Approved by (Customer)',
    'cot.label.valida_hasta': 'Valid until',
    'cot.nota_legal': '<strong>Note:</strong> This estimate is valid for <strong>15 calendar days</strong>. Prices in {moneda_nombre} ({moneda_codigo}).'
  };

  // Título del documento en el PDF (chip del encabezado).
  var PDF_DOC_TITLES_EN = {
    formato: 'Work Order',
    cotizacion: 'Estimate',
    'cuenta-cobro': 'Invoice'
  };

  // Textos del PDF de Cuenta de Cobro (jsPDF), nombres de archivo y mensajes de WhatsApp.
  var DOC_TEXT_EN = {
    'cc.pdf.title': 'INVOICE',
    'cc.pdf.tax_id': 'Tax ID',
    'cc.pdf.tel': 'Phone',
    'cc.pdf.from': 'FROM',
    'cc.pdf.bill_to': 'BILL TO',
    'cc.pdf.name': 'Name',
    'cc.pdf.id_tax': 'ID / Tax ID',
    'cc.pdf.company': 'Company',
    'cc.pdf.address': 'Address',
    'cc.pdf.web': 'Website',
    'cc.pdf.issued': 'Issued',
    'cc.pdf.due': 'Due',
    'cc.pdf.col_desc': 'Description',
    'cc.pdf.col_qty': 'Qty',
    'cc.pdf.col_unit': 'Unit Price',
    'cc.pdf.col_total': 'Amount',
    'cc.pdf.subtotal': 'Subtotal',
    'cc.pdf.withholding': 'Withholding',
    'cc.pdf.total': 'TOTAL DUE',
    'cc.pdf.payment': 'PAYMENT DETAILS',
    'cc.pdf.bank': 'Bank',
    'cc.pdf.account_type': 'Account type',
    'cc.pdf.account_no': 'Account No.',
    'cc.pdf.holder': 'Account holder',
    'cc.pdf.holder_doc': 'Tax ID',
    'cc.pdf.notes': 'Notes',
    'cc.pdf.sig_provider': 'Technician signature',
    'cc.pdf.sig_customer': 'Customer signature',
    'cc.pdf.footer': 'Generated with ARPA Suite · Try it free at arpatechnologyglobal.com · © 2026',
    'cc.pdf.account.Ahorros': 'Savings',
    'cc.pdf.account.Corriente': 'Checking',
    'file.cot': 'Estimate',
    'file.cc': 'Invoice',
    'file.formato': 'WorkOrder',
    'msg.cot': 'Hi {nombre}, here is Estimate #{numero} from {company}. Please review it and let us know if you have any questions.',
    'msg.formato': 'Hi {nombre}, here is Work Order #{numero} dated {fecha} from {company}. Please review it and let us know if you have any questions.',
    'msg.cc': 'Hi {nombre}, here is Invoice {numero} from {company} for {total}. Please let us know if you have any questions.\n{company} 📞 {tel}',
    'msg.attach_note': ' (PDF attached.)',
    'msg.default_name': 'there',
    'msg.default_company': 'our company'
  };

  var DOC_TYPE_KEYS = {
    formato: 'header.doc_type.formato',
    cotizacion: 'header.doc_type.cotizacion',
    catalogo: 'header.doc_type.catalogo',
    'cuenta-cobro': 'header.doc_type.cuenta_cobro',
    historial: 'header.doc_type.historial'
  };

  function readStoredLang() {
    try {
      var stored = localStorage.getItem(STORAGE_KEY);
      if (stored === 'en' || stored === 'es') return stored;
    } catch (e) { /* ignore */ }
    return 'es';
  }

  function interpolate(str, vars) {
    if (!str || !vars) return str;
    return String(str).replace(/\{(\w+)\}/g, function (_, key) {
      return vars[key] != null ? vars[key] : '{' + key + '}';
    });
  }

  // 'en' solo mientras se arma un PDF con idioma de documento inglés; null el resto del tiempo.
  var pdfDocLang = null;

  function activeLang() {
    return pdfDocLang || currentLang;
  }

  function getLang() {
    // Durante un PDF en inglés los módulos que preguntan el idioma (impuesto, tabla) renderizan en inglés.
    return activeLang();
  }

  function pdfTextEn(key) {
    var overrides = getCountryOverrides('en');
    if (overrides && overrides[key] != null) return overrides[key];
    if (PDF_EN[key] != null) return PDF_EN[key];
    if (I18N_EN[key] != null) return I18N_EN[key];
    if (I18N_ES[key] != null) return I18N_ES[key];
    return key;
  }

  function t(key, vars) {
    if (pdfDocLang === 'en') return interpolate(pdfTextEn(key), vars);
    var overrides = getCountryOverrides(currentLang);
    var text = overrides && overrides[key];
    if (text == null) {
      var dict = currentLang === 'en' ? I18N_EN : I18N_ES;
      text = dict[key];
    }
    if (text == null && currentLang === 'en') text = I18N_EN[key];
    if (text == null) text = key;
    return interpolate(text, vars);
  }

  function translateIn(key, lang) {
    var useLang = lang === 'en' ? 'en' : 'es';
    var overrides = getCountryOverrides(useLang);
    var text = overrides && overrides[key];
    if (text == null) {
      var dict = useLang === 'en' ? I18N_EN : I18N_ES;
      text = dict[key];
    }
    if (text == null) text = key;
    return text;
  }

  function storeDefaultKey(key, value) {
    if (key && value != null && I18N_ES[key] == null) {
      I18N_ES[key] = value;
    }
  }


  // LAB: textos de módulos propios del LAB (Orden de Trabajo, etc.). Solo rellena claves que falten;
  // nunca reemplaza un texto que ya venga de producción o de la página.
  function supplementLabKeys() {
    var es = {
      'header.doc_type.formato': "Orden de Trabajo",
      'header.doc_type.cotizacion': "Cotización",
      'header.doc_type.catalogo': "Mi Catálogo",
      'header.doc_type.cuenta_cobro': "Cuenta de Cobro",
      'header.doc_type.historial': "Historial de Servicios",
      'formato.placeholder.telefono': "Número de contacto",
      'formato.placeholder.ciudad': "Ciudad",
      'header.validation_badge_ready': "Arpa Suite · Listo",
      'formato.garantia.header': "Garantía – {company}",
      'formato.garantia.exclusiones.body': "<strong>Exclusiones de garantía:</strong> La garantía no aplica sobre daños causados por descargas eléctricas, sobretensiones, rayos u otras causas externas. Tampoco aplica cuando el equipo ha sido intervenido por <strong>personal no autorizado por {company}</strong>.",
      'formato.firma.tecnico_named': "Firma Técnico – {name}",
      'cot.firma.elaborado_named': "Elaborado por – {name}",
      'formato.puerta.cortina_enrollable': "Cortina enrollable",
      'formato.placeholder.tipo_otra': "Especifique...",
      'formato.titulo.electricidad': "Tipo de Trabajo Eléctrico",
      'formato.titulo.metalmecanica': "Tipo de Trabajo Metalmecánico",
      'formato.titulo.solar': "Tipo de Sistema Solar",
      'formato.titulo.refrigeracion': "Tipo de Equipo",
      'formato.titulo.cctv': "Tipo de Sistema de Seguridad",
      'formato.titulo.plomeria': "Tipo de Trabajo Hidráulico",
      'formato.titulo.gas': "Tipo de Trabajo de Gas",
      'formato.titulo.plagas': "Tipo de Servicio",
      'formato.titulo.linea_blanca': "Tipo de Electrodoméstico",
      'cot.nota_legal': "<strong>Nota:</strong> Cotización válida por <strong>15 días calendario</strong>. Precios en {moneda_nombre} ({moneda_codigo}).",
      'alert.cotizacion.pdf_descargado_wa': "Se descargó el PDF de la cotización. Adjúntelo en el chat de WhatsApp que se abrirá a continuación.",
      'alert.pdf.no_generado_manual': "No se pudo generar el PDF. Adjúntelo manualmente desde su galería o archivos recientes.",
      'alert.pdf.jspdf_no_cargo': "No se pudo cargar jsPDF. Recargue la aplicación e intente de nuevo.",
      'alert.pdf.adjuntar_manual': "Adjunte el PDF manualmente desde su galería o archivos recientes.",
      'alert.cuenta_cobro.pdf_no_generado': "No se pudo generar el PDF. Los datos del formulario se conservaron; intente de nuevo.",
      'alert.historial.registro_no_encontrado': "Registro no encontrado.",
      'alert.historial.documento_restaurado': "Documento restaurado. Revisa los datos y genera el PDF.",
      'confirm.historial.eliminar_registro': "¿Eliminar este registro del historial?",
      'alert.historial.no_hay_registros': "No hay registros para exportar.",
      'confirm.catalogo.eliminar_producto': "¿Eliminar \"{label}\" del catálogo?",
      'alert.catalogo.no_eliminar_categoria': "No se puede eliminar: hay {count} producto(s) en esta categoría.",
      'confirm.catalogo.eliminar_categoria': "¿Eliminar la categoría \"{name}\"?",
      'alert.catalogo.formato_no_soportado': "Formato no soportado. Use .xlsx, .xls o .csv",
      'alert.catalogo.sin_productos_encontrados': "No se encontraron productos. Verifique que la primera fila tenga las columnas: Nombre, Referencia, Precio, Unidad, Marca, Categoría.",
      'alert.catalogo.error_leer_archivo': "Error al leer el archivo: {detail}",
      'alert.catalogo.formato_invalido': "formato inválido",
      'confirm.catalogo.reemplazar': "¿Reemplazar el catálogo de este oficio con estos {count} productos?",
      'confirm.catalogo.agregar': "¿Agregar estos {count} productos a los existentes de este oficio?",
      'alert.catalogo.reemplazado': "Catálogo reemplazado: {count} productos importados.",
      'alert.catalogo.agregados': "{count} productos agregados.",
      'alert.catalogo.omitidos': "{count} omitidos por referencia duplicada.",
      'alert.numeracion.configure_iniciales_pyme': "En plan PYME configure las iniciales del técnico en Configuración.",
      'alert.oficios.sin_catalogo_base': "No hay catálogo base disponible para este oficio.",
      'alert.oficios.catalogo_base_cargado': "Catálogo base cargado: {count} producto(s) agregado(s) en {label}.",
      'alert.oficios.catalogo_ya_cargado': "El catálogo base de {label} ya estaba cargado ({total} productos). No se agregaron duplicados.",
      'confirm.oficios.cambiar_oficio': "Vas a cambiar de {from} a {to}. Esto eliminará los productos de {from} de tu catálogo (los que agregaste manualmente en otras categorías no se tocan). ¿Continuar?",
      'alert.catalogo.no_guardado': "No se pudo guardar el catálogo. Intente de nuevo.",
      'alert.catalogo.marca_cargado': "Catálogo {marca} cargado: {count} productos.",
      'alert.catalogo.modulo_no_disponible': "El módulo de catálogos por marca no está disponible.",
      'alert.brand.logo_no_guardado_quota': "No se pudo guardar el logo. Intente con una imagen más pequeña o en otro formato.",
      'alert.brand.config_no_guardada': "No se pudo guardar la configuración. Si subió un logo, pruebe con una imagen más pequeña.",
      'alert.brand.imagen_invalida': "Seleccione una imagen válida (PNG, JPG o WebP).",
      'alert.brand.imagen_muy_grande': "La imagen es demasiado grande. Máximo ~15 MB.",
      'alert.brand.imagen_no_procesada': "No se pudo procesar la imagen. Pruebe con otra foto.",
      'alert.brand.imagen_no_leida': "No se pudo leer la imagen.",
      'alert.brand.campos_obligatorios': "Complete todos los campos obligatorios marcados con *.",
      'alert.brand.pyme_codigo_requerido': "En plan PYME debe indicar las iniciales o código del técnico (ej. PJ).",
      'alert.brand.codigo_tecnico_formato': "Use 2 a 4 letras o números para el código del técnico.",
      'alert.numeracion.pyme_codigo_y_guardar': "En plan PYME indique las iniciales o código del técnico (ej. PJ) y guarde la configuración.",
      'alert.catalogo.nombre_obligatorio': "El nombre es obligatorio.",
      'alert.catalogo.referencia_obligatoria': "La referencia es obligatoria.",
      'alert.catalogo.precio_invalido': "Ingrese un precio unitario válido.",
      'alert.catalogo.categoria_invalida': "Seleccione una categoría válida.",
      'alert.catalogo.referencia_duplicada': "Ya existe un producto con esa referencia.",
      'alert.catalogo.categoria_nombre_obligatorio': "El nombre de la categoría es obligatorio.",
      'alert.catalogo.categoria_duplicada': "Ya existe una categoría con ese nombre.",
      'ui.catalogo.editar_producto': "Editar producto",
      'ui.catalogo.nuevo_producto': "Nuevo producto",
      'ui.catalogo.editar_categoria': "Editar categoría",
      'ui.catalogo.nueva_categoria': "Nueva categoría",
      'ui.catalogo.crear_primera_categoria': "+ Crear primera categoría",
      'ui.catalogo.nueva_categoria_btn': "+ Nueva categoría",
      'ui.catalogo.sin_resultados_busqueda': "Sin resultados para la búsqueda.",
      'aria.catalogo.editar': "Editar",
      'aria.catalogo.eliminar': "Eliminar",
      'aria.catalogo.editar_categoria': "Editar categoría",
      'aria.catalogo.eliminar_categoria': "Eliminar categoría",
      'header.placeholder.formato_number': "OT-001",
      'menu.formato': "OT",
      'formato.section.materiales': "Materiales utilizados",
      'ot.status.label': "Estado",
      'ot.estado.borrador': "Borrador",
      'ot.estado.programada': "Programada",
      'ot.estado.en_ejecucion': "En ejecución",
      'ot.estado.finalizada': "Finalizada",
      'ot.estado.cerrada': "Cerrada",
      'ot.lock.note': "Esta orden está cerrada. Puede consultar o generar PDF, pero no se modifica.",
      'ot.section.programacion': "Programación",
      'ot.label.fecha_programada': "Fecha programada",
      'ot.label.hora_programada': "Hora programada",
      'ot.label.inicio': "Inicio",
      'ot.label.fin': "Finalización",
      'ot.btn.guardar': "Guardar borrador",
      'ot.btn.programar': "Programar",
      'ot.btn.iniciar': "Iniciar trabajo",
      'ot.btn.finalizar': "Finalizar trabajo",
      'ot.btn.cerrar': "Cerrar OT",
      'ot.mat.hint': "Registro de materiales usados en este trabajo. No descuenta inventario.",
      'ot.mat.header.obs': "Observación",
      'ot.mat.agregar': "+ Agregar material",
      'ot.mat.quitar': "Quitar",
      'ot.mat.placeholder.desc': "Ej: Fotocelda",
      'ot.mat.placeholder.obs': "Opcional",
      'ot.alert.cerrada_no_editar': "Esta orden está cerrada y no se puede modificar.",
      'ot.alert.borrador_guardado': "Borrador guardado en este dispositivo.",
      'ot.alert.no_programar_avanzada': "No se puede programar una orden que ya está en ejecución o finalizada.",
      'ot.alert.falta_programacion': "Indique fecha y hora programada para programar la orden.",
      'ot.alert.programada': "Orden programada.",
      'ot.alert.no_iniciar_cerrada': "No se puede iniciar una orden cerrada.",
      'ot.alert.no_iniciar_finalizada': "Esta orden ya está finalizada.",
      'ot.alert.ya_en_ejecucion': "El trabajo ya está en ejecución.",
      'ot.alert.iniciada': "Trabajo iniciado. Se registró la hora de inicio.",
      'ot.alert.no_finalizar': "Solo se puede finalizar una orden que está en ejecución.",
      'ot.alert.finalizada': "Trabajo finalizado. Complete observaciones, fotos y firmas antes de cerrar.",
      'ot.alert.no_cerrar': "Solo se puede cerrar una orden que esté finalizada.",
      'ot.alert.cerrada': "Orden de trabajo cerrada y guardada en el historial.",
      'ui.historial.estado': "Estado",
      'ui.historial.cliente': "Cliente",
      'ui.historial.concepto': "Concepto",
      'ui.historial.ciudad': "Ciudad",
      'ui.historial.fecha': "Fecha",
      'ui.historial.total': "Total",
      'ui.historial.eliminar': "Eliminar",
      'aria.historial.eliminar_registro': "Eliminar registro",
      'ui.historial.ver_documento': "Ver documento",
      'ui.historial.sin_descripcion': "Sin descripción",
      'ui.cotizacion.sin_resultados': "Sin resultados",
      'ui.cotizacion.tabla_vacia': "Agregue productos o ítems de cobro",
      'alert.firma.falta_firma_cliente': "Falta la firma del cliente para generar el documento.",
      'onboarding.demo.titulo': "Catálogo BFT, Accessmatic, Elite y NAS",
      'onboarding.demo.pregunta': "¿Deseas precargar {count} productos?",
      'brand.banco.configurar': "Configure datos bancarios en Ajustes ⚙️",
      'brand.banco.completar': "Complete banco y número de cuenta en Ajustes ⚙️",
      'brand.banco.linea': "Datos para consignación: {bank} · Cuenta {tipo} · N° {numero}",
      'cobros.vacio': "Sin ítems de cobro. Use + para agregar.",
      'cobros.descripcion': "Descripción",
      'cobros.descripcion_placeholder': "Descripción del ítem",
      'cobros.valor_cop': "Valor ({moneda})",
      'cobros.quitar': "Quitar",
      'cobros.item_generico': "Ítem de cobro",
      'pricing.default.instalacion': "Instalación",
      'pricing.default.visita_tecnica': "Visita Técnica",
      'pricing.default.mantenimiento': "Mantenimiento Preventivo",
      'pricing.default.reparacion': "Reparación",
      'pricing.default.mano_obra': "Mano de Obra (hora)",
      'brand.footer.global': "Generado con ARPA Suite · Pruébala gratis en arpatechnologyglobal.com · © 2026",
      'brand.company_name.placeholder': "NOMBRE DE TU EMPRESA",
      'brand.company_contact.placeholder': "Configure su empresa en <strong>⚙️ Ajustes</strong> para personalizar este documento.",
      'brand.screen_footer.placeholder': "Configure los datos de su empresa en ⚙️ Ajustes",
      'settings.section.currency': "Moneda",
      'settings.label.currency': "Moneda de tus documentos",
      'currency.cop': "🇨🇴 COP — Peso colombiano",
      'currency.usd': "🇺🇸 USD — Dólar estadounidense",
      'currency.mxn': "🇲🇽 MXN — Peso mexicano",
      'currency.pen': "🇵🇪 PEN — Sol peruano",
      'currency.clp': "🇨🇱 CLP — Peso chileno",
      'currency.name.cop': "pesos colombianos",
      'currency.name.usd': "dólares estadounidenses",
      'currency.name.mxn': "pesos mexicanos",
      'currency.name.pen': "soles peruanos",
      'currency.name.clp': "pesos chilenos",
      'cot.table.pvp_unit': "PRECIO UNIT.",
      'cat.aviso.precios_convertidos': "Precios de referencia convertidos desde Colombia. Revísalos antes de cotizar.",
      'settings.label.country': "País",
      'settings.label.country_hint': "Define automáticamente moneda e impuesto de tus documentos",
      'cc.cuenta.clabe': "CLABE",
      'tax.label.iva': "IVA",
      'tax.label.igv': "IGV",
      'tax.label.sales_tax': "Impuesto sobre ventas",
      'hist.no_results': "No se encontraron resultados.",
      'ui.historial.sin_subir': "⚠ Sin subir a la nube",
      'ui.historial.numero_repetido': "⚠ Número repetido: revise antes de enviar",
      'alert.historial.numero_repetido': "Ya existe otro documento con el número {numero}. Se guardó aparte (no se borró el anterior). Revise el número antes de enviarlo al cliente."
    };
    var en = {
      'ot.status.label': "Status",
      'ot.estado.borrador': "Draft",
      'ot.estado.programada': "Scheduled",
      'ot.estado.en_ejecucion': "In progress",
      'ot.estado.finalizada': "Finished",
      'ot.estado.cerrada': "Closed",
      'ot.lock.note': "This work order is closed. You can review it or generate a PDF, but it cannot be edited.",
      'ot.section.programacion': "Scheduling",
      'ot.label.fecha_programada': "Scheduled date",
      'ot.label.hora_programada': "Scheduled time",
      'ot.label.inicio': "Start",
      'ot.label.fin': "End",
      'ot.btn.guardar': "Save draft",
      'ot.btn.programar': "Schedule",
      'ot.btn.iniciar': "Start work",
      'ot.btn.finalizar': "Finish work",
      'ot.btn.cerrar': "Close WO",
      'ot.mat.hint': "Materials used on this job. Does not deduct inventory.",
      'ot.mat.header.obs': "Note",
      'ot.mat.agregar': "+ Add material",
      'ot.mat.quitar': "Remove",
      'ot.mat.placeholder.desc': "E.g.: Photocell",
      'ot.mat.placeholder.obs': "Optional",
      'ot.alert.cerrada_no_editar': "This work order is closed and cannot be edited.",
      'ot.alert.borrador_guardado': "Draft saved on this device.",
      'ot.alert.no_programar_avanzada': "A work order already in progress or finished cannot be scheduled.",
      'ot.alert.falta_programacion': "Enter scheduled date and time to schedule the work order.",
      'ot.alert.programada': "Work order scheduled.",
      'ot.alert.no_iniciar_cerrada': "A closed work order cannot be started.",
      'ot.alert.no_iniciar_finalizada': "This work order is already finished.",
      'ot.alert.ya_en_ejecucion': "Work is already in progress.",
      'ot.alert.iniciada': "Work started. Start time was recorded.",
      'ot.alert.no_finalizar': "Only a work order in progress can be finished.",
      'ot.alert.finalizada': "Work finished. Complete notes, photos and signatures before closing.",
      'ot.alert.no_cerrar': "Only a finished work order can be closed.",
      'ot.alert.cerrada': "Work order closed and saved to history.",
      'ui.historial.estado': "Status",
      'hist.no_results': "No results found.",
      'ui.historial.sin_subir': "⚠ Not uploaded to the cloud",
      'ui.historial.numero_repetido': "⚠ Duplicate number: check before sending",
      'alert.historial.numero_repetido': "Another document already has number {numero}. This one was saved separately (the previous one was not deleted). Check the number before sending it to the customer."
    };
    Object.keys(es).forEach(function (k) { if (I18N_ES[k] == null) I18N_ES[k] = es[k]; });
    Object.keys(en).forEach(function (k) { if (I18N_EN[k] == null) I18N_EN[k] = en[k]; });
  }

  function supplementSpanishKeys() {
    Object.assign(I18N_ES, {
      'cc.cuenta.clabe': 'CLABE',
      'cat.aviso.precios_convertidos': 'Precios de referencia convertidos desde Colombia. Revísalos antes de cotizar.',
      'header.doc_type.cotizacion': '💰 Cotización',
      'settings.section.license': 'Licencia',
      'settings.license.plan': 'Plan',
      'settings.license.code': 'Código (últimos 6)',
      'settings.license.expiry': 'Vencimiento',
      'settings.license.no_expiry': 'Sin vencimiento',
      'settings.license.change': 'Cambiar licencia',
      'settings.license.confirm_change': '¿Cambiar el código de licencia? La empresa, el catálogo, el historial y la numeración se conservan.',
      'settings.label.warranty_terms': 'Términos de garantía',
      'settings.label.client_requirements': 'Requisitos para el cliente',
      'settings.hint.legal_docs': 'Si lo deja vacío, se usa el texto estándar (cambia con el idioma). Si escribe el suyo, se usa tal cual en Cotización y Formato.',
      'license_gate.subtitle_enter_code': 'Ingrese su código de licencia',
      'trial.banner.days_left': 'Prueba gratis: quedan {days} días',
      'alert.numeracion.sin_licencia': 'Sin licencia activa. Revise Configuración → Licencia.',
      'header.doc_type.catalogo': '📦 Mi Catálogo',
      'header.doc_type.cuenta_cobro': '🧾 Cuenta de Cobro',
      'header.doc_type.historial': '📋 Historial de Servicios',
      'header.validation_badge_ready': 'Arpa Suite · Listo',
      'formato.garantia.header': 'Garantía – {company}',
      'formato.garantia.exclusiones.body': '<strong>Exclusiones de garantía:</strong> La garantía no aplica sobre daños causados por descargas eléctricas, sobretensiones, rayos u otras causas externas. Tampoco aplica cuando el equipo ha sido intervenido por <strong>personal no autorizado por {company}</strong>.',
      'formato.firma.tecnico_named': 'Firma Técnico – {name}',
      'cot.firma.elaborado_named': 'Elaborado por – {name}',
      'formato.puerta.cortina_enrollable': 'Cortina enrollable',
      'formato.placeholder.tipo_otra': 'Especifique...',
      'formato.titulo.electricidad': 'Tipo de Trabajo Eléctrico',
      'formato.titulo.metalmecanica': 'Tipo de Trabajo Metalmecánico',
      'formato.titulo.solar': 'Tipo de Sistema Solar',
      'formato.titulo.refrigeracion': 'Tipo de Equipo',
      'formato.titulo.cctv': 'Tipo de Sistema de Seguridad',
      'formato.titulo.plomeria': 'Tipo de Trabajo Hidráulico',
      'formato.titulo.gas': 'Tipo de Trabajo de Gas',
      'formato.titulo.plagas': 'Tipo de Servicio',
      'formato.titulo.linea_blanca': 'Tipo de Electrodoméstico',
      'cot.nota_legal': '<strong>Nota:</strong> Cotización válida por <strong>15 días calendario</strong>. Precios en {moneda_nombre} ({moneda_codigo}).',
      'alert.cotizacion.pdf_descargado_wa': 'Se descargó el PDF de la cotización. Adjúntelo en el chat de WhatsApp que se abrirá a continuación.',
      'alert.pdf.no_generado_manual': 'No se pudo generar el PDF. Adjúntelo manualmente desde su galería o archivos recientes.',
      'alert.pdf.jspdf_no_cargo': 'No se pudo cargar jsPDF. Recargue la aplicación e intente de nuevo.',
      'alert.pdf.adjuntar_manual': 'Adjunte el PDF manualmente desde su galería o archivos recientes.',
      'alert.cuenta_cobro.pdf_no_generado': 'No se pudo generar el PDF. Los datos del formulario se conservaron; intente de nuevo.',
      'alert.historial.registro_no_encontrado': 'Registro no encontrado.',
      'alert.historial.documento_restaurado': 'Documento restaurado. Revisa los datos y genera el PDF.',
      'confirm.historial.eliminar_registro': '¿Eliminar este registro del historial?',
      'alert.historial.no_hay_registros': 'No hay registros para exportar.',
      'confirm.catalogo.eliminar_producto': '¿Eliminar "{label}" del catálogo?',
      'alert.catalogo.no_eliminar_categoria': 'No se puede eliminar: hay {count} producto(s) en esta categoría.',
      'confirm.catalogo.eliminar_categoria': '¿Eliminar la categoría "{name}"?',
      'alert.catalogo.formato_no_soportado': 'Formato no soportado. Use .xlsx, .xls o .csv',
      'alert.catalogo.sin_productos_encontrados': 'No se encontraron productos. Verifique que la primera fila tenga las columnas: Nombre, Referencia, Precio, Unidad, Marca, Categoría.',
      'alert.catalogo.error_leer_archivo': 'Error al leer el archivo: {detail}',
      'alert.catalogo.formato_invalido': 'formato inválido',
      'confirm.catalogo.reemplazar': '¿Reemplazar el catálogo de este oficio con estos {count} productos?',
      'confirm.catalogo.agregar': '¿Agregar estos {count} productos a los existentes de este oficio?',
      'alert.catalogo.reemplazado': 'Catálogo reemplazado: {count} productos importados.',
      'alert.catalogo.agregados': '{count} productos agregados.',
      'alert.catalogo.omitidos': '{count} omitidos por referencia duplicada.',
      'alert.numeracion.configure_iniciales_pyme': 'En plan PYME configure las iniciales del técnico en Configuración.',
      'alert.oficios.sin_catalogo_base': 'No hay catálogo base disponible para este oficio.',
      'alert.oficios.catalogo_base_cargado': 'Catálogo base cargado: {count} producto(s) agregado(s) en {label}.',
      'alert.oficios.catalogo_ya_cargado': 'El catálogo base de {label} ya estaba cargado ({total} productos). No se agregaron duplicados.',
      'confirm.oficios.cambiar_oficio': 'Vas a cambiar de {from} a {to}. Esto eliminará los productos de {from} de tu catálogo (los que agregaste manualmente en otras categorías no se tocan). ¿Continuar?',
      'alert.catalogo.no_guardado': 'No se pudo guardar el catálogo. Intente de nuevo.',
      'alert.catalogo.marca_cargado': 'Catálogo {marca} cargado: {count} productos.',
      'alert.catalogo.modulo_no_disponible': 'El módulo de catálogos por marca no está disponible.',
      'alert.brand.logo_no_guardado_quota': 'No se pudo guardar el logo. Intente con una imagen más pequeña o en otro formato.',
      'alert.brand.config_no_guardada': 'No se pudo guardar la configuración. Si subió un logo, pruebe con una imagen más pequeña.',
      'alert.brand.imagen_invalida': 'Seleccione una imagen válida (PNG, JPG o WebP).',
      'alert.brand.imagen_muy_grande': 'La imagen es demasiado grande. Máximo ~15 MB.',
      'alert.brand.imagen_no_procesada': 'No se pudo procesar la imagen. Pruebe con otra foto.',
      'alert.brand.imagen_no_leida': 'No se pudo leer la imagen.',
      'alert.brand.campos_obligatorios': 'Complete todos los campos obligatorios marcados con *.',
      'alert.brand.pyme_codigo_requerido': 'En plan PYME debe indicar las iniciales o código del técnico (ej. PJ).',
      'alert.brand.codigo_tecnico_formato': 'Use 2 a 4 letras o números para el código del técnico.',
      'alert.numeracion.pyme_codigo_y_guardar': 'En plan PYME indique las iniciales o código del técnico (ej. PJ) y guarde la configuración.',
      'alert.catalogo.nombre_obligatorio': 'El nombre es obligatorio.',
      'alert.catalogo.referencia_obligatoria': 'La referencia es obligatoria.',
      'alert.catalogo.precio_invalido': 'Ingrese un precio unitario válido.',
      'alert.catalogo.categoria_invalida': 'Seleccione una categoría válida.',
      'alert.catalogo.referencia_duplicada': 'Ya existe un producto con esa referencia.',
      'alert.catalogo.categoria_nombre_obligatorio': 'El nombre de la categoría es obligatorio.',
      'alert.catalogo.categoria_duplicada': 'Ya existe una categoría con ese nombre.',
      'ui.catalogo.editar_producto': 'Editar producto',
      'ui.catalogo.nuevo_producto': 'Nuevo producto',
      'ui.catalogo.editar_categoria': 'Editar categoría',
      'ui.catalogo.nueva_categoria': 'Nueva categoría',
      'ui.catalogo.crear_primera_categoria': '+ Crear primera categoría',
      'ui.catalogo.nueva_categoria_btn': '+ Nueva categoría',
      'ui.catalogo.sin_resultados_busqueda': 'Sin resultados para la búsqueda.',
      'aria.catalogo.editar': 'Editar',
      'aria.catalogo.eliminar': 'Eliminar',
      'aria.catalogo.editar_categoria': 'Editar categoría',
      'aria.catalogo.eliminar_categoria': 'Eliminar categoría',
      'ui.historial.cliente': 'Cliente',
      'ui.historial.concepto': 'Concepto',
      'ui.historial.ciudad': 'Ciudad',
      'ui.historial.fecha': 'Fecha',
      'ui.historial.total': 'Total',
      'ui.historial.eliminar': 'Eliminar',
      'aria.historial.eliminar_registro': 'Eliminar registro',
      'ui.historial.ver_documento': 'Ver documento',
      'ui.historial.sin_descripcion': 'Sin descripción',
      'ui.cotizacion.sin_resultados': 'Sin resultados',
      'ui.cotizacion.tabla_vacia': 'Agregue productos o ítems de cobro',
      'alert.firma.falta_firma_cliente': 'Falta la firma del cliente para generar el documento.',
      'onboarding.demo.titulo': 'Catálogo BFT, Accessmatic, Elite y NAS',
      'onboarding.demo.pregunta': '¿Deseas precargar {count} productos?',
      'brand.banco.configurar': 'Configure datos bancarios en Ajustes ⚙️',
      'brand.banco.completar': 'Complete banco y número de cuenta en Ajustes ⚙️',
      'brand.banco.linea': 'Datos para consignación: {bank} · Cuenta {tipo} · N° {numero}',
      'cobros.vacio': 'Sin ítems de cobro. Use + para agregar.',
      'cobros.descripcion': 'Descripción',
      'cobros.descripcion_placeholder': 'Descripción del ítem',
      'cobros.valor_cop': 'Valor ({moneda})',
      'cobros.quitar': 'Quitar',
      'cobros.item_generico': 'Ítem de cobro',
      'pricing.default.instalacion': 'Instalación',
      'pricing.default.visita_tecnica': 'Visita Técnica',
      'pricing.default.mantenimiento': 'Mantenimiento Preventivo',
      'pricing.default.reparacion': 'Reparación',
      'pricing.default.mano_obra': 'Mano de Obra (hora)',
      'brand.footer.global': 'Generado con ARPA Suite · Pruébala gratis en arpatechnologyglobal.com · © 2026',
      'brand.company_name.placeholder': 'NOMBRE DE TU EMPRESA',
      'brand.company_contact.placeholder': 'Configure su empresa en <strong>⚙️ Ajustes</strong> para personalizar este documento.',
      'brand.screen_footer.placeholder': 'Configure los datos de su empresa en ⚙️ Ajustes',
      'settings.section.currency': 'Moneda',
      'settings.label.country': 'País',
      'settings.label.country_hint': 'Define automáticamente moneda e impuesto de tus documentos',
      'settings.label.currency': 'Moneda de tus documentos',
      'currency.cop': '🇨🇴 COP — Peso colombiano',
      'currency.usd': '🇺🇸 USD — Dólar estadounidense',
      'currency.mxn': '🇲🇽 MXN — Peso mexicano',
      'currency.pen': '🇵🇪 PEN — Sol peruano',
      'currency.clp': '🇨🇱 CLP — Peso chileno',
      'currency.name.cop': 'pesos colombianos',
      'currency.name.usd': 'dólares estadounidenses',
      'currency.name.mxn': 'pesos mexicanos',
      'currency.name.pen': 'soles peruanos',
      'currency.name.clp': 'pesos chilenos',
      'tax.label.iva': 'IVA',
      'tax.label.igv': 'IGV',
      'tax.label.sales_tax': 'Impuesto sobre ventas'
    });
  }

  function captureDefaults() {
    if (defaultsCaptured) return;
    document.querySelectorAll('[data-i18n]').forEach(function (el) {
      var key = el.getAttribute('data-i18n');
      if (!key) return;
      var val = el.textContent;
      if (!el.hasAttribute('data-i18n-default')) {
        el.setAttribute('data-i18n-default', val);
      }
      storeDefaultKey(key, el.getAttribute('data-i18n-default') || val);
    });
    document.querySelectorAll('[data-i18n-placeholder]').forEach(function (el) {
      var key = el.getAttribute('data-i18n-placeholder');
      if (!key) return;
      var val = el.getAttribute('placeholder') || '';
      if (!el.hasAttribute('data-i18n-default-placeholder')) {
        el.setAttribute('data-i18n-default-placeholder', val);
      }
      storeDefaultKey(key, el.getAttribute('data-i18n-default-placeholder') || val);
    });
    document.querySelectorAll('[data-i18n-title]').forEach(function (el) {
      var key = el.getAttribute('data-i18n-title');
      if (!key) return;
      var val = el.getAttribute('title') || '';
      if (!el.hasAttribute('data-i18n-default-title')) {
        el.setAttribute('data-i18n-default-title', val);
      }
      storeDefaultKey(key, el.getAttribute('data-i18n-default-title') || val);
    });
    document.querySelectorAll('[data-i18n-aria-label]').forEach(function (el) {
      var key = el.getAttribute('data-i18n-aria-label');
      if (!key) return;
      var val = el.getAttribute('aria-label') || '';
      if (!el.hasAttribute('data-i18n-default-aria')) {
        el.setAttribute('data-i18n-default-aria', val);
      }
      storeDefaultKey(key, el.getAttribute('data-i18n-default-aria') || val);
    });
    document.querySelectorAll('[data-i18n-html]').forEach(function (el) {
      var key = el.getAttribute('data-i18n-html');
      if (!key) return;
      var val = el.innerHTML;
      if (!el.hasAttribute('data-i18n-default-html')) {
        el.setAttribute('data-i18n-default-html', val);
      }
      storeDefaultKey(key, el.getAttribute('data-i18n-default-html') || val);
    });
    defaultsCaptured = true;
  }

  function resolveText(key, lang) {
    if (lang === 'en') {
      if (I18N_EN[key] != null) return I18N_EN[key];
      if (I18N_ES[key] != null) return I18N_ES[key];
      return key;
    }
    return I18N_ES[key] != null ? I18N_ES[key] : key;
  }

  // ── Garantía por oficio ─────────────────────────────────────────────────────
  // Automatismos usa los textos de siempre (los del HTML). Los demás oficios usan los suyos,
  // salvo que la empresa haya escrito su propia garantía en Configuración (eso lo maneja arpa-brand).
  var WARRANTY_BY_OFICIO = {
    metalmecanica: {
      es: ['La garantía de soldadura y mano de obra es de 1 año a partir de la fecha del servicio. Chapas y cerraduras tienen la garantía del fabricante.',
        'Recomendamos lubricar bisagras, rieles y chapas cada 6 meses, y repintar si aparece óxido.',
        'golpes, forzamiento, óxido por falta de mantenimiento o modificaciones hechas por terceros'],
      en: ['Welding and labor are warranted for 1 year from the service date. Locks carry the manufacturer\'s warranty.',
        'We recommend lubricating hinges, rails and locks every 6 months, and repainting if rust appears.',
        'impacts, forced entry, rust from lack of maintenance, or modifications made by third parties']
    },
    electricidad: {
      es: ['La garantía de mano de obra es de 1 año a partir de la fecha del servicio. Los materiales tienen la garantía del fabricante.',
        'Recomendamos revisar el tablero y las conexiones una vez al año.',
        'sobrecargas, descargas eléctricas o rayos, o conexiones hechas por terceros'],
      en: ['Labor is warranted for 1 year from the service date. Materials carry the manufacturer\'s warranty.',
        'We recommend inspecting the electrical panel and connections once a year.',
        'overloads, electrical surges or lightning, or connections made by third parties']
    },
    gas: {
      es: ['La garantía de mano de obra es de 1 año a partir de la fecha del servicio. Los gasodomésticos tienen la garantía del fabricante.',
        'Recomendamos revisar fugas y combustión una vez al año.',
        'manipulación por personal no certificado, golpes o cambios de presión en la red de gas'],
      en: ['Labor is warranted for 1 year from the service date. Gas appliances carry the manufacturer\'s warranty.',
        'We recommend a leak and combustion check once a year.',
        'handling by non-certified personnel, impacts, or pressure changes in the gas supply']
    },
    refrigeracion: {
      es: ['La garantía de instalación es de 1 año a partir de la fecha del servicio. El compresor y el equipo tienen la garantía del fabricante.',
        'Recomendamos limpiar los filtros cada mes y hacer mantenimiento cada 6 meses.',
        'falta de mantenimiento, voltaje inestable o recargas de gas hechas por terceros'],
      en: ['Installation is warranted for 1 year from the service date. The compressor and unit carry the manufacturer\'s warranty.',
        'We recommend cleaning the filters monthly and a maintenance service every 6 months.',
        'lack of maintenance, unstable voltage, or refrigerant recharges by third parties']
    },
    cctv: {
      es: ['La garantía de instalación es de 1 año a partir de la fecha del servicio. Cámaras, DVR y equipos tienen la garantía del fabricante (normalmente de 1 a 2 años).',
        'Recomendamos revisar grabación, disco y conexiones cada 6 meses.',
        'descargas eléctricas, vandalismo, o cambios de claves o configuración hechos por terceros'],
      en: ['Installation is warranted for 1 year from the service date. Cameras, DVRs and equipment carry the manufacturer\'s warranty (usually 1 to 2 years).',
        'We recommend checking recording, hard drive and connections every 6 months.',
        'electrical surges, vandalism, or password or configuration changes made by third parties']
    },
    plomeria: {
      es: ['La garantía de mano de obra es de 6 meses a partir de la fecha del servicio. Grifería y accesorios tienen la garantía del fabricante.',
        'Recomendamos revisar fugas y desagües cada 6 meses.',
        'obstrucciones por mal uso, presión excesiva o daños en tubería que no fue intervenida'],
      en: ['Labor is warranted for 6 months from the service date. Faucets and fittings carry the manufacturer\'s warranty.',
        'We recommend checking for leaks and drain flow every 6 months.',
        'clogs caused by misuse, excessive pressure, or damage to piping that was not serviced']
    },
    plagas: {
      es: ['La efectividad del servicio está garantizada por 30 días. Si la plaga reaparece en ese tiempo, el refuerzo no tiene costo.',
        'Recomendamos un servicio preventivo cada 3 meses.',
        'no seguir las recomendaciones de limpieza o reinfestación desde predios vecinos'],
      en: ['Treatment effectiveness is guaranteed for 30 days. If the pest returns within that time, the follow-up treatment is free of charge.',
        'We recommend a preventive service every 3 months.',
        'not following the cleaning recommendations, or reinfestation from neighboring properties']
    },
    linea_blanca: {
      es: ['La garantía de la reparación es de 3 meses sobre la pieza cambiada y la falla atendida.',
        'Recomendamos mantenimiento una vez al año.',
        'fallas distintas a la reparada, voltaje inestable, golpes o humedad'],
      en: ['The repair is warranted for 3 months on the replaced part and the fault that was fixed.',
        'We recommend a maintenance service once a year.',
        'faults other than the one repaired, unstable voltage, impacts, or moisture']
    },
    solar: {
      es: ['La garantía de instalación es de 1 año a partir de la fecha del servicio. Paneles, inversor y baterías tienen la garantía del fabricante.',
        'Recomendamos limpiar los paneles y revisar las conexiones cada 6 meses.',
        'sombra nueva sobre los paneles, granizo o caída de objetos, o baterías descargadas por mal uso'],
      en: ['Installation is warranted for 1 year from the service date. Panels, inverter and batteries carry the manufacturer\'s warranty.',
        'We recommend cleaning the panels and checking connections every 6 months.',
        'new shading on the panels, hail or falling objects, or batteries drained by misuse']
    },
    // Solo LAB: borrador pendiente de aprobación de Arlen.
    taller_motos: {
      es: ['La garantía de mano de obra es de 3 meses o 3.000 km, lo que ocurra primero. Los repuestos tienen la garantía del fabricante.',
        'Recomendamos cambio de aceite y revisión general cada 3.000 km o según el manual de la moto.',
        'mal uso, caídas o accidentes, falta de mantenimiento o reparaciones hechas por terceros'],
      en: ['Labor is warranted for 3 months or 3,000 km, whichever comes first. Parts carry the manufacturer\'s warranty.',
        'We recommend an oil change and general check every 3,000 km or as the motorcycle manual indicates.',
        'misuse, falls or accidents, lack of maintenance, or repairs made by third parties']
    },
    construccion: {
      es: ['La garantía de mano de obra es de 1 año a partir de la entrega del trabajo: fisuras en juntas, desprendimientos o fallas por mala instalación. Los materiales tienen la garantía del fabricante.',
        'Recomendamos revisar juntas, pintura e impermeabilización una vez al año.',
        'humedad o filtraciones de origen externo, golpes, asentamientos de la construcción o modificaciones hechas por terceros'],
      en: ['Labor is warranted for 1 year from completion: joint cracks, detachment or failures caused by faulty installation. Materials carry the manufacturer\'s warranty.',
        'We recommend checking joints, paint and waterproofing once a year.',
        'external moisture or leaks, impacts, building settlement, or modifications made by third parties']
    },
    // Oficio general ("Mi oficio no está aquí"): texto neutro que el técnico puede ajustar.
    otro: {
      es: ['La garantía de mano de obra es de 3 meses a partir de la fecha del servicio. Los materiales y equipos tienen la garantía del fabricante.',
        'Recomendamos una revisión periódica del trabajo realizado, al menos cada 6 meses.',
        'mal uso, golpes o accidentes, falta de mantenimiento o intervenciones hechas por terceros'],
      en: ['Labor is warranted for 3 months from the service date. Materials and equipment carry the manufacturer\'s warranty.',
        'We recommend a periodic check of the work done, at least every 6 months.',
        'misuse, impacts or accidents, lack of maintenance, or work done by third parties']
    }
  };

  function registerWarrantyKeys() {
    Object.keys(WARRANTY_BY_OFICIO).forEach(function (id) {
      var es = WARRANTY_BY_OFICIO[id].es;
      var en = WARRANTY_BY_OFICIO[id].en;
      I18N_ES['formato.garantia.tiempo.body.' + id] = es[0];
      I18N_ES['formato.garantia.mantenimiento.body.' + id] = es[1];
      I18N_ES['formato.garantia.exclusiones.body_static.' + id] = 'La garantía no aplica sobre daños por ' + es[2] + '.';
      I18N_ES['formato.garantia.exclusiones.body.' + id] = '<strong>Exclusiones de garantía:</strong> La garantía no aplica sobre daños por ' + es[2] +
        '. Tampoco aplica cuando el trabajo ha sido intervenido por <strong>personal no autorizado por {company}</strong>.';
      I18N_EN['formato.garantia.tiempo.body.' + id] = en[0];
      I18N_EN['formato.garantia.mantenimiento.body.' + id] = en[1];
      I18N_EN['formato.garantia.exclusiones.body_static.' + id] = 'The warranty does not cover damage from ' + en[2] + '.';
      I18N_EN['formato.garantia.exclusiones.body.' + id] = '<strong>Warranty exclusions:</strong> The warranty does not cover damage from ' + en[2] +
        '. It also does not apply when the work has been serviced by <strong>personnel not authorized by {company}</strong>.';
    });
  }

  function warrantyOficioId() {
    var id = global.ArpaOficios?.getActiveFormatoOficioId?.() || 'automatismos';
    return WARRANTY_BY_OFICIO[id] ? id : null;
  }

  function warrantyKey(base) {
    var id = warrantyOficioId();
    return id ? base + '.' + id : base;
  }

  /** Cambia la llave de los textos de garantía al oficio activo; así pantalla y PDF (ES/EN) usan la misma. */
  function syncWarrantyKeys() {
    document.querySelectorAll('[data-arpa-warranty-part]').forEach(function (el) {
      var base = el.getAttribute('data-arpa-warranty-part');
      if (!el.hasAttribute('data-arpa-warranty-default')) {
        el.setAttribute('data-arpa-warranty-default', el.getAttribute('data-i18n-default-html') || el.innerHTML);
      }
      var key = warrantyKey(base);
      el.setAttribute('data-i18n-html', key);
      el.setAttribute('data-i18n-default-html', key === base ? el.getAttribute('data-arpa-warranty-default') : I18N_ES[key]);
    });
  }

  function applyAttributeSet(selector, attr, defaultAttr, lang) {
    document.querySelectorAll(selector).forEach(function (el) {
      var key = el.getAttribute(attr);
      if (!key) return;
      if (lang === 'es') {
        var def = el.getAttribute(defaultAttr);
        if (def != null) {
          if (attr === 'data-i18n-placeholder') el.setAttribute('placeholder', def);
          else if (attr === 'data-i18n-title') el.setAttribute('title', def);
          else if (attr === 'data-i18n-aria-label') el.setAttribute('aria-label', def);
          else if (attr === 'data-i18n-html') el.innerHTML = def;
          else el.textContent = def;
        }
      } else {
        var text = resolveText(key, lang);
        if (attr === 'data-i18n-placeholder') el.setAttribute('placeholder', text);
        else if (attr === 'data-i18n-title') el.setAttribute('title', text);
        else if (attr === 'data-i18n-aria-label') el.setAttribute('aria-label', text);
        else if (attr === 'data-i18n-html') el.innerHTML = text;
        else el.textContent = text;
      }
    });
  }

  function apply(lang) {
    // Mientras se arma un PDF en inglés, otros módulos llaman apply() (p. ej. arpa-formato-tipo):
    // se re-aplica el inglés del documento y NO se cambia ni se guarda el idioma de la app.
    if (pdfDocLang === 'en') {
      applyPdfEnglishPass();
      return;
    }
    lang = lang === 'en' ? 'en' : 'es';
    currentLang = lang;
    try {
      localStorage.setItem(STORAGE_KEY, lang);
    } catch (e) { /* ignore */ }
    document.documentElement.lang = lang;
    syncWarrantyKeys();
    applyAttributeSet('[data-i18n]', 'data-i18n', 'data-i18n-default', lang);
    applyAttributeSet('[data-i18n-placeholder]', 'data-i18n-placeholder', 'data-i18n-default-placeholder', lang);
    applyAttributeSet('[data-i18n-title]', 'data-i18n-title', 'data-i18n-default-title', lang);
    applyAttributeSet('[data-i18n-aria-label]', 'data-i18n-aria-label', 'data-i18n-default-aria', lang);
    applyAttributeSet('[data-i18n-html]', 'data-i18n-html', 'data-i18n-default-html', lang);
    applyCountryLabels();
    updateLangButtons(lang);
    refreshDocTypeLabel();
    refreshBrandTexts();
    window.ArpaBrand?.applyToUI?.();
    refreshDocTypeLabel();
    window.ArpaCobros?.refreshDefaultLabels?.('cot');
  }

  function setLang(lang) {
    apply(lang === 'en' ? 'en' : 'es');
  }

  function updateLangButtons(lang) {
    var btnEs = document.getElementById('lang-btn-es');
    var btnEn = document.getElementById('lang-btn-en');
    if (btnEs) btnEs.classList.toggle('active', lang === 'es');
    if (btnEn) btnEn.classList.toggle('active', lang === 'en');
  }

  function bindLangSwitch() {
    var btnEs = document.getElementById('lang-btn-es');
    var btnEn = document.getElementById('lang-btn-en');
    if (btnEs) {
      btnEs.addEventListener('click', function () { setLang('es'); });
    }
    if (btnEn) {
      btnEn.addEventListener('click', function () { setLang('en'); });
    }
  }

  function getCompanyName() {
    if (global.ArpaBrand && typeof global.ArpaBrand.getSettings === 'function') {
      var s = global.ArpaBrand.getSettings();
      if (s && s.companyName && s.companyName.trim()) return s.companyName.trim();
    }
    var el = document.getElementById('brand-verification-company');
    var fromDom = el && el.textContent.trim();
    if (fromDom && !/^su empresa$/i.test(fromDom)) return fromDom;
    return 'Su Empresa';
  }

  function getTechnicianName() {
    if (global.ArpaBrand && typeof global.ArpaBrand.getSettings === 'function') {
      var s = global.ArpaBrand.getSettings();
      if (s && s.technicianName && s.technicianName.trim()) return s.technicianName.trim();
    }
    var tech = document.getElementById('campo-tecnico-responsable');
    if (tech && tech.value.trim()) return tech.value.trim();
    var cotNom = document.getElementById('cot-elaborado-nombre');
    if (cotNom && cotNom.value.trim()) return cotNom.value.trim();
    return '';
  }

  function captureBrandDefaultsIfNeeded() {
    if (brandDefaultsCaptured) return;
    var header = document.getElementById('brand-warranty-header');
    if (header) brandDefaults['brand-warranty-header'] = header.innerHTML;
    var cotHeader = document.getElementById('cot-warranty-header');
    if (cotHeader) brandDefaults['cot-warranty-header'] = cotHeader.innerHTML;
    var exclusion = document.getElementById('brand-warranty-exclusion');
    if (exclusion) brandDefaults['brand-warranty-exclusion'] = exclusion.innerHTML;
    var companyEl = document.getElementById('brand-verification-company');
    if (companyEl && companyEl.parentElement) {
      brandDefaults['brand-verification-p'] = companyEl.parentElement.innerHTML;
    }
    var nota = document.getElementById('cot-nota-legal');
    if (nota) brandDefaults['cot-nota-legal'] = nota.innerHTML;
    var techLabel = document.getElementById('brand-technician-signature-label');
    if (techLabel) brandDefaults['brand-technician-signature-label'] = techLabel.textContent;
    var cotLabel = document.getElementById('cot-elaborado-label');
    if (cotLabel) brandDefaults['cot-elaborado-label'] = cotLabel.textContent;
    var validation = document.getElementById('validation-text');
    if (validation) brandDefaults['validation-text'] = validation.textContent;
    brandDefaultsCaptured = true;
  }

  var pdfBackup = null;

  function pushBackup(items, el, kind, value) {
    if (!el) return;
    items.push({ el: el, kind: kind, value: value });
  }

  function applySpanishInRoot(root, items) {
    if (!root) return;
    root.querySelectorAll('[data-i18n]').forEach(function (el) {
      var def = el.getAttribute('data-i18n-default');
      if (def == null) return;
      pushBackup(items, el, 'textContent', el.textContent);
      el.textContent = def;
    });
    root.querySelectorAll('[data-i18n-placeholder]').forEach(function (el) {
      var def = el.getAttribute('data-i18n-default-placeholder');
      if (def == null) return;
      pushBackup(items, el, 'placeholder', el.getAttribute('placeholder') || '');
      el.setAttribute('placeholder', def);
    });
    root.querySelectorAll('[data-i18n-title]').forEach(function (el) {
      var def = el.getAttribute('data-i18n-default-title');
      if (def == null) return;
      pushBackup(items, el, 'title', el.getAttribute('title') || '');
      el.setAttribute('title', def);
    });
    root.querySelectorAll('[data-i18n-aria-label]').forEach(function (el) {
      var def = el.getAttribute('data-i18n-default-aria');
      if (def == null) return;
      pushBackup(items, el, 'aria-label', el.getAttribute('aria-label') || '');
      el.setAttribute('aria-label', def);
    });
    root.querySelectorAll('[data-i18n-html]').forEach(function (el) {
      var def = el.getAttribute('data-i18n-default-html');
      if (def == null) return;
      pushBackup(items, el, 'innerHTML', el.innerHTML);
      el.innerHTML = def;
    });
  }

  function applyPdfBrandSpanish(items) {
    var company = getCompanyName();
    var techName = getTechnicianName();

    var warrantyHeader = document.getElementById('brand-warranty-header');
    if (warrantyHeader) {
      pushBackup(items, warrantyHeader, 'innerHTML', warrantyHeader.innerHTML);
      warrantyHeader.innerHTML = '<span class="shield">🛡️</span> ' + interpolate(resolveText('formato.garantia.header', 'es'), { company: company });
    }
    var cotWarrantyHeader = document.getElementById('cot-warranty-header');
    if (cotWarrantyHeader) {
      pushBackup(items, cotWarrantyHeader, 'innerHTML', cotWarrantyHeader.innerHTML);
      cotWarrantyHeader.innerHTML = '<span class="shield">🛡️</span> ' + resolveText('formato.garantia.header_static', 'es');
    }
    var warrantyExclusion = document.getElementById('brand-warranty-exclusion');
    if (warrantyExclusion) {
      pushBackup(items, warrantyExclusion, 'innerHTML', warrantyExclusion.innerHTML);
      warrantyExclusion.innerHTML = interpolate(resolveText(warrantyKey('formato.garantia.exclusiones.body'), 'es'), { company: company });
    }
    var verificationCompany = document.getElementById('brand-verification-company');
    if (verificationCompany && verificationCompany.parentElement) {
      pushBackup(items, verificationCompany.parentElement, 'innerHTML', verificationCompany.parentElement.innerHTML);
      verificationCompany.parentElement.innerHTML = interpolate(resolveText('formato.verification', 'es'), { company: company });
    }
    var cotNota = document.getElementById('cot-nota-legal');
    if (cotNota && global.ArpaBrand && typeof global.ArpaBrand.getCotNotaLegalHtml === 'function') {
      pushBackup(items, cotNota, 'innerHTML', cotNota.innerHTML);
      cotNota.innerHTML = global.ArpaBrand.getCotNotaLegalHtml();
    }
    var techSigLabel = document.getElementById('brand-technician-signature-label');
    if (techSigLabel) {
      pushBackup(items, techSigLabel, 'textContent', techSigLabel.textContent);
      techSigLabel.textContent = techName
        ? interpolate(resolveText('formato.firma.tecnico_named', 'es'), { name: techName })
        : resolveText('formato.firma.tecnico', 'es');
    }
    var cotElabLabel = document.getElementById('cot-elaborado-label');
    if (cotElabLabel) {
      pushBackup(items, cotElabLabel, 'textContent', cotElabLabel.textContent);
      cotElabLabel.textContent = techName
        ? interpolate(resolveText('cot.firma.elaborado_named', 'es'), { name: techName })
        : resolveText('cot.firma.elaborado', 'es');
    }
  }

  // ── PDF en inglés (idioma del documento = English) ─────────────────────────
  function getDocLang() {
    try {
      return localStorage.getItem(DOC_LANG_KEY) === 'en' ? 'en' : 'es';
    } catch (e) { return 'es'; }
  }

  function setDocLang(lang) {
    var value = lang === 'en' ? 'en' : 'es';
    try { localStorage.setItem(DOC_LANG_KEY, value); } catch (e) { /* ignore */ }
    var sel = document.getElementById('settings-doc-lang');
    if (sel && sel.value !== value) sel.value = value;
    return value;
  }

  function isEnglishDoc() {
    return getDocLang() === 'en';
  }

  /** Texto del documento: con Español devuelve `esText` tal cual (cero cambios). */
  function docText(key, esText, vars) {
    if (!isEnglishDoc()) return esText;
    var en = DOC_TEXT_EN[key] != null ? DOC_TEXT_EN[key] : (PDF_EN[key] != null ? PDF_EN[key] : I18N_EN[key]);
    return interpolate(en != null ? en : esText, vars);
  }

  /** Fecha del documento: con English 'YYYY-MM-DD' → 'MM/DD/YYYY'; con Español sin cambios. */
  function docDate(value) {
    if (!isEnglishDoc()) return value;
    var m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(value || '').trim());
    return m ? (m[2] + '/' + m[3] + '/' + m[1]) : value;
  }

  /** Etiqueta del impuesto ("Sales tax 0%") en el idioma del documento, o null con Español. */
  function docTaxLabel() {
    if (!isEnglishDoc()) return null;
    var prev = pdfDocLang;
    pdfDocLang = 'en';
    try {
      return global.ArpaPricing?.getTaxLabelText?.()?.full || null;
    } finally {
      pdfDocLang = prev;
    }
  }

  /** Mensaje de WhatsApp para el cliente en inglés, o null con Español (el llamador usa su texto de siempre). */
  function docShareMessage(kind, vars) {
    if (!isEnglishDoc() || !DOC_TEXT_EN['msg.' + kind]) return null;
    var v = Object.assign({}, vars || {});
    if (!v.nombre) v.nombre = DOC_TEXT_EN['msg.default_name'];
    if (!v.company) v.company = DOC_TEXT_EN['msg.default_company'];
    return interpolate(DOC_TEXT_EN['msg.' + kind], v).replace(/ 📞 $/, '');
  }

  var pdfEnglishState = null;

  function getPdfRoots(viewId) {
    var page = document.querySelector('.page');
    return [
      document.getElementById(viewId),
      page ? page.querySelector('.header') : null,
      document.getElementById('formato-video-qr-print'),
      document.getElementById('suite-footer')
    ].filter(Boolean);
  }

  function applyEnglishInRoot(root, vars) {
    root.querySelectorAll('[data-i18n]').forEach(function (el) {
      if (el.id === 'doc-type-label') return;
      var key = el.getAttribute('data-i18n');
      if (key) el.textContent = interpolate(pdfTextEn(key), vars);
    });
    [
      ['[data-i18n-placeholder]', 'data-i18n-placeholder', 'placeholder'],
      ['[data-i18n-title]', 'data-i18n-title', 'title'],
      ['[data-i18n-aria-label]', 'data-i18n-aria-label', 'aria-label']
    ].forEach(function (set) {
      root.querySelectorAll(set[0]).forEach(function (el) {
        var key = el.getAttribute(set[1]);
        if (key) el.setAttribute(set[2], interpolate(pdfTextEn(key), vars));
      });
    });
    root.querySelectorAll('[data-i18n-html]').forEach(function (el) {
      var key = el.getAttribute('data-i18n-html');
      if (key) el.innerHTML = interpolate(pdfTextEn(key), vars);
    });
  }

  function backupHtml(el) {
    if (!el || !pdfEnglishState) return;
    if (pdfEnglishState.html.some(function (b) { return b.el === el; })) return;
    pdfEnglishState.html.push({ el: el, value: el.innerHTML });
  }

  /** Aplica el inglés a todo lo que sale en el PDF. Se puede repetir (otros módulos llaman apply()). */
  function applyPdfEnglishPass() {
    if (!pdfEnglishState) return;
    var vars = { company: getCompanyName(), name: getTechnicianName() };
    pdfEnglishState.roots.forEach(function (root) {
      applyEnglishInRoot(root, vars);
      applyCountryLabels(root);
    });
    refreshBrandTexts();
    refreshDocTypeLabel();
    global.ArpaBrand?.syncBankBlocksForPrint?.();
    global.ArpaCotizacion?.syncTaxLabels?.();

    // Pie "Generado con ARPA Suite…" (se respeta el vacío de White Label).
    var footerEn = pdfTextEn('brand.footer.global');
    ['cot-print-footer-global'].forEach(function (id) {
      var el = document.getElementById(id);
      if (el && el.textContent.trim()) el.textContent = footerEn;
    });
    var sealText = document.querySelector('#arpa-global-seal .suite-footer-global-text');
    if (sealText && sealText.textContent.trim()) sealText.textContent = footerEn;

    // Orden de trabajo: estado ("Draft") y unidades de materiales (solo el texto visible; el valor no cambia).
    var badge = document.getElementById('formato-ot-badge');
    if (badge && global.ArpaOT?.estadoLabel) {
      backupHtml(badge);
      badge.textContent = global.ArpaOT.estadoLabel(badge.getAttribute('data-estado'));
    }
    var UNITS_EN = { Unidad: 'Unit', Metro: 'Meter', Servicio: 'Service', Hora: 'Hour' };
    document.querySelectorAll('.ot-mat-unidad option').forEach(function (opt) {
      var en = UNITS_EN[opt.getAttribute('value')];
      if (!en) return;
      backupHtml(opt);
      opt.textContent = en;
    });

    // "NIT" no significa nada para un cliente en EE. UU.: se muestra "Tax ID" (México conserva RFC).
    var taxId = global.ArpaPricing?.getTaxIdLabel?.() || 'NIT';
    if (taxId === 'NIT') {
      ['brand-company-contact', 'cot-print-footer-local', 'brand-screen-footer'].forEach(function (id) {
        var el = document.getElementById(id);
        if (!el || !/\bNIT\b/.test(el.innerHTML)) return;
        backupHtml(el);
        el.innerHTML = el.innerHTML.replace(/\bNIT\b/g, 'Tax ID');
      });
    }
  }

  /** Fechas: el PDF copia el valor del input; se muestra MM/DD/YYYY y se restaura al terminar. */
  function swapDateInputsForPdf(roots) {
    roots.forEach(function (root) {
      root.querySelectorAll('input[type="date"]').forEach(function (el) {
        var value = el.value;
        if (!value) return;
        pdfEnglishState.dates.push({ el: el, value: value });
        el.type = 'text';
        el.value = docDate(value);
      });
    });
  }

  function preparePdfEnglish(viewId) {
    captureDefaults();
    captureBrandDefaultsIfNeeded();
    pdfEnglishState = {
      viewKey: String(viewId || '').replace('view-', ''),
      roots: getPdfRoots(viewId),
      dates: [],
      html: [],
      htmlLang: document.documentElement.lang
    };
    pdfDocLang = 'en';
    // arpa-brand decide el texto de "requisitos del cliente" según <html lang>.
    document.documentElement.lang = 'en';
    applyPdfEnglishPass();
    swapDateInputsForPdf(pdfEnglishState.roots);
  }

  function restorePdfEnglish() {
    var state = pdfEnglishState;
    pdfDocLang = null;
    pdfEnglishState = null;
    if (!state) return;
    state.dates.forEach(function (d) {
      try {
        d.el.type = 'date';
        d.el.value = d.value;
      } catch (e) { /* ignore */ }
    });
    state.html.forEach(function (b) { b.el.innerHTML = b.value; });
    document.documentElement.lang = state.htmlLang || currentLang;
    // Vuelve a pintar la app en su idioma (lo mismo que hace el botón ES/EN).
    apply(currentLang);
  }

  /** Prepara el PDF en el idioma del documento (usado por el envío del formato por WhatsApp). */
  function preparePdfDocument(viewId) {
    preparePdfSpanish(viewId);
  }

  function restorePdfDocument() {
    restorePdfSpanish();
  }

  function bindDocLangSetting() {
    var sel = document.getElementById('settings-doc-lang');
    if (!sel || sel.__arpaDocLangBound) return;
    sel.__arpaDocLangBound = true;
    sel.value = getDocLang();
    sel.addEventListener('change', function () { setDocLang(sel.value); });
  }

  function preparePdfSpanish(viewId) {
    // Idioma del documento = English → PDF en inglés. Con Español (por defecto) sigue igual que siempre.
    if (isEnglishDoc()) {
      preparePdfEnglish(viewId);
      return;
    }
    captureDefaults();
    captureBrandDefaultsIfNeeded();
    syncWarrantyKeys();
    pdfBackup = { items: [] };
    var viewRoot = document.getElementById(viewId);
    var page = document.querySelector('.page');
    var header = page ? page.querySelector('.header') : null;
    var qrPrint = document.getElementById('formato-video-qr-print');
    [viewRoot, header, qrPrint].forEach(function (root) {
      applySpanishInRoot(root, pdfBackup.items);
    });
    applyPdfBrandSpanish(pdfBackup.items);
    [viewRoot, header, qrPrint].forEach(function (root) {
      applyCountryLabels(root);
    });
    var viewKey = String(viewId || '').replace('view-', '');
    var docType = document.getElementById('doc-type-label');
    if (docType) {
      pushBackup(pdfBackup.items, docType, 'textContent', docType.textContent);
      docType.textContent = chipDocTypeText(resolveText(DOC_TYPE_KEYS[viewKey] || DOC_TYPE_KEYS.formato, 'es'));
    }
  }

  function restorePdfSpanish() {
    if (pdfEnglishState) {
      restorePdfEnglish();
      return;
    }
    if (!pdfBackup) return;
    pdfBackup.items.forEach(function (item) {
      if (!item.el) return;
      if (item.kind === 'placeholder') item.el.setAttribute('placeholder', item.value);
      else if (item.kind === 'title') item.el.setAttribute('title', item.value);
      else if (item.kind === 'aria-label') item.el.setAttribute('aria-label', item.value);
      else item.el[item.kind] = item.value;
    });
    pdfBackup = null;
    refreshBrandTexts();
  }

  function applyCotNotaLegal() {
    var cotNota = document.getElementById('cot-nota-legal');
    if (cotNota && global.ArpaBrand && typeof global.ArpaBrand.getCotNotaLegalHtml === 'function') {
      cotNota.innerHTML = global.ArpaBrand.getCotNotaLegalHtml();
    }
  }

  function refreshBrandTexts() {
    captureBrandDefaultsIfNeeded();
    var lang = activeLang();
    var company = getCompanyName();
    var techName = getTechnicianName();

    if (lang === 'es') {
      var header = document.getElementById('brand-warranty-header');
      if (header && brandDefaults['brand-warranty-header'] != null) {
        header.innerHTML = brandDefaults['brand-warranty-header'];
      }
      var cotHeader = document.getElementById('cot-warranty-header');
      if (cotHeader && brandDefaults['cot-warranty-header'] != null) {
        cotHeader.innerHTML = brandDefaults['cot-warranty-header'];
      }
      var exclusion = document.getElementById('brand-warranty-exclusion');
      if (exclusion && warrantyOficioId()) {
        exclusion.innerHTML = interpolate(resolveText(warrantyKey('formato.garantia.exclusiones.body'), 'es'), { company: company });
      } else if (exclusion && brandDefaults['brand-warranty-exclusion'] != null) {
        exclusion.innerHTML = brandDefaults['brand-warranty-exclusion'];
      }
      var companyEl = document.getElementById('brand-verification-company');
      if (companyEl && companyEl.parentElement && brandDefaults['brand-verification-p'] != null) {
        companyEl.parentElement.innerHTML = brandDefaults['brand-verification-p'];
      }
      var nota = document.getElementById('cot-nota-legal');
      if (nota && brandDefaults['cot-nota-legal'] != null) {
        nota.innerHTML = brandDefaults['cot-nota-legal'];
      }
      var techLabel = document.getElementById('brand-technician-signature-label');
      if (techLabel && brandDefaults['brand-technician-signature-label'] != null) {
        techLabel.textContent = brandDefaults['brand-technician-signature-label'];
      }
      var cotLabel = document.getElementById('cot-elaborado-label');
      if (cotLabel && brandDefaults['cot-elaborado-label'] != null) {
        cotLabel.textContent = brandDefaults['cot-elaborado-label'];
      }
      applyCotNotaLegal();
      if (global.ArpaBrand && typeof global.ArpaBrand.applyLegalCopyToDocuments === 'function') {
        global.ArpaBrand.applyLegalCopyToDocuments();
      }
      return;
    }

    var warrantyHeader = document.getElementById('brand-warranty-header');
    if (warrantyHeader) {
      warrantyHeader.innerHTML = '<span class="shield">🛡️</span> ' + t('formato.garantia.header', { company: company });
    }
    var cotWarrantyHeader = document.getElementById('cot-warranty-header');
    if (cotWarrantyHeader) {
      cotWarrantyHeader.innerHTML = '<span class="shield">🛡️</span> ' + t('formato.garantia.header_static');
    }
    var warrantyExclusion = document.getElementById('brand-warranty-exclusion');
    if (warrantyExclusion) {
      warrantyExclusion.innerHTML = t(warrantyKey('formato.garantia.exclusiones.body'), { company: company });
    }
    var verificationCompany = document.getElementById('brand-verification-company');
    if (verificationCompany && verificationCompany.parentElement) {
      verificationCompany.parentElement.innerHTML = t('formato.verification', { company: company });
    }
    var techSigLabel = document.getElementById('brand-technician-signature-label');
    if (techSigLabel) {
      techSigLabel.textContent = techName
        ? t('formato.firma.tecnico_named', { name: techName })
        : t('formato.firma.tecnico');
    }
    var cotElabLabel = document.getElementById('cot-elaborado-label');
    if (cotElabLabel) {
      cotElabLabel.textContent = techName
        ? t('cot.firma.elaborado_named', { name: techName })
        : t('cot.firma.elaborado');
    }
    applyCotNotaLegal();
    if (global.ArpaBrand && typeof global.ArpaBrand.applyLegalCopyToDocuments === 'function') {
      global.ArpaBrand.applyLegalCopyToDocuments();
    }
  }

  function chipDocTypeText(text) {
    var cleaned = String(text || '').replace(/^[^A-Za-zÁÉÍÓÚÜÑáéíóúüñ]+/, '').trim();
    return cleaned || String(text || '');
  }

  function resolveCurrentView(preferredView) {
    if (preferredView && DOC_TYPE_KEYS[preferredView]) return preferredView;
    var visible = document.querySelector('.suite-view:not([hidden])');
    if (visible && visible.id && visible.id.indexOf('view-') === 0) {
      var fromDom = visible.id.slice(5);
      if (DOC_TYPE_KEYS[fromDom]) return fromDom;
    }
    if (global.ArpaViews && typeof global.ArpaViews.getCurrentView === 'function') {
      var fromApi = global.ArpaViews.getCurrentView();
      if (fromApi && DOC_TYPE_KEYS[fromApi]) return fromApi;
    }
    return 'formato';
  }

  function getCountryPlaceholders(country) {
    var map = {
      CO: { phone: '+57 300 000 0000', cityEs: 'Medellín', cityEn: 'Medellín' },
      MX: { phone: '+52 55 0000 0000', cityEs: 'Ciudad de México', cityEn: 'Mexico City' },
      CL: { phone: '+56 9 0000 0000', cityEs: 'Santiago', cityEn: 'Santiago' },
      PE: { phone: '+51 987 654 321', cityEs: 'Lima', cityEn: 'Lima' },
      US: { phone: '+1 555 000 0000', cityEs: 'Miami', cityEn: 'Miami' }
    };
    return map[country] || map.CO;
  }

  function getCountryOverrides(lang) {
    var country = (global.ArpaPricing && typeof global.ArpaPricing.getCountryCode === 'function')
      ? global.ArpaPricing.getCountryCode()
      : 'CO';
    var ph = getCountryPlaceholders(country);
    // En Colombia se dice cerrajería; en los demás países, herrería.
    var oficioMetal = country === 'CO' ? 'Cerrajería y Metalmecánica' : 'Herrería y Metalmecánica';
    var es = {
      'oficio.metalmecanica': oficioMetal,
      'formato.titulo.metalmecanica': country === 'CO' ? 'Tipo de Trabajo de Cerrajería' : 'Tipo de Trabajo de Herrería',
      'cot.table.pvp_unit': 'PRECIO UNIT.',
      'formato.placeholder.telefono': ph.phone,
      'trial_capture.placeholder_phone': 'Ej: ' + ph.phone,
      'formato.placeholder.ciudad': ph.cityEs
    };
    var en = {
      'cot.table.pvp_unit': 'UNIT PRICE',
      'formato.placeholder.telefono': ph.phone,
      'trial_capture.placeholder_phone': 'E.g. ' + ph.phone,
      'formato.placeholder.ciudad': ph.cityEn
    };
    if (country === 'MX') {
      Object.assign(es, {
        'settings.label.nit': 'RFC',
        'formato.label.nit_cedula': 'RFC',
        'formato.placeholder.nit_cedula': 'RFC',
        'formato.firma.placeholder.doc': 'RFC',
        'settings.label.holder_doc_optional': 'RFC del titular (opcional)',
        'settings.label.technician_doc_optional': 'RFC del técnico (opcional)',
        'settings.label.account_number': 'CLABE / Número de cuenta',
        'settings.placeholder.account_number': 'CLABE (18 dígitos)',
        'cc.cobrador.cedula_nit': 'RFC personal',
        'cc.cobrador.nit_empresa': 'RFC empresa',
        'cc.label.nit_cc': 'RFC',
        'cc.label.nit_titular': 'RFC titular',
        'cc.placeholder.doc_titular': 'RFC del titular',
        'cc.cuenta.clabe': 'CLABE',
        'tax.label.iva': 'IVA',
        'cot.nota_legal': '<strong>Nota:</strong> Cotización válida por <strong>15 días calendario</strong>. Precios en {moneda_nombre} ({moneda_codigo}).',
        'brand.banco.linea': 'Datos para transferencia: {bank} · {tipo} · {numero}'
      });
      Object.assign(en, {
        'settings.label.nit': 'RFC',
        'formato.label.nit_cedula': 'RFC',
        'formato.placeholder.nit_cedula': 'RFC',
        'formato.firma.placeholder.doc': 'RFC',
        'settings.label.holder_doc_optional': 'Holder RFC (optional)',
        'settings.label.technician_doc_optional': 'Technician RFC (optional)',
        'settings.label.account_number': 'CLABE / Account number',
        'settings.placeholder.account_number': 'CLABE (18 digits)',
        'cc.cobrador.cedula_nit': 'Personal RFC',
        'cc.cobrador.nit_empresa': 'Company RFC',
        'cc.label.nit_cc': 'RFC',
        'cc.label.nit_titular': 'Holder RFC',
        'cc.placeholder.doc_titular': 'Holder RFC',
        'cc.cuenta.clabe': 'CLABE',
        'tax.label.iva': 'VAT',
        'cot.nota_legal': '<strong>Note:</strong> Quote valid for <strong>15 calendar days</strong>. Prices in {moneda_nombre} ({moneda_codigo}).',
        'brand.banco.linea': 'Transfer details: {bank} · {tipo} · No. {numero}'
      });
    }
    if (country === 'PE') {
      // Perú: la empresa usa RUC y la persona DNI (no NIT ni cédula). Cuenta: número o CCI.
      Object.assign(es, {
        'settings.label.nit': 'RUC',
        'formato.label.nit_cedula': 'RUC / DNI',
        'formato.placeholder.nit_cedula': 'RUC o DNI',
        'formato.firma.placeholder.doc': 'DNI',
        'settings.label.holder_doc_optional': 'RUC / DNI del titular (opcional)',
        'settings.label.technician_doc_optional': 'DNI del técnico (opcional)',
        'settings.label.account_number': 'Número de cuenta / CCI',
        'settings.placeholder.account_number': 'CCI (20 dígitos) o número de cuenta',
        'cc.cobrador.cedula_nit': 'DNI personal',
        'cc.cobrador.nit_empresa': 'RUC empresa',
        'cc.label.nit_cc': 'RUC / DNI',
        'cc.label.nit_titular': 'RUC / DNI titular',
        'cc.placeholder.doc_titular': 'RUC o DNI del titular'
      });
      Object.assign(en, {
        'settings.label.nit': 'RUC',
        'formato.label.nit_cedula': 'RUC / DNI',
        'formato.placeholder.nit_cedula': 'RUC or DNI',
        'formato.firma.placeholder.doc': 'DNI',
        'settings.label.holder_doc_optional': 'Holder RUC / DNI (optional)',
        'settings.label.technician_doc_optional': 'Technician DNI (optional)',
        'settings.label.account_number': 'Account number / CCI',
        'settings.placeholder.account_number': 'CCI (20 digits) or account number',
        'cc.cobrador.cedula_nit': 'Personal DNI',
        'cc.cobrador.nit_empresa': 'Company RUC',
        'cc.label.nit_cc': 'RUC / DNI',
        'cc.label.nit_titular': 'Holder RUC / DNI',
        'cc.placeholder.doc_titular': 'Holder RUC or DNI'
      });
    }
    return lang === 'en' ? en : es;
  }

  function applyCountryLabels(root) {
    var scope = root || document;
    if (!scope.querySelectorAll) return;
    var overrides = getCountryOverrides(activeLang());
    scope.querySelectorAll('[data-i18n]').forEach(function (el) {
      if (el.id === 'doc-type-label') return;
      var key = el.getAttribute('data-i18n');
      if (!key) return;
      var text = overrides[key];
      if (text == null) return;
      el.textContent = interpolate(text);
    });
    scope.querySelectorAll('[data-i18n-placeholder]').forEach(function (el) {
      var key = el.getAttribute('data-i18n-placeholder');
      if (!key || overrides[key] == null) return;
      el.setAttribute('placeholder', overrides[key]);
    });
    ocultarClabeFueraDeMexico(scope);
  }

  /** CLABE es solo de México: en otros países la opción no se ofrece (si ya está elegida, se deja). */
  function ocultarClabeFueraDeMexico(scope) {
    var country = (global.ArpaPricing && typeof global.ArpaPricing.getCountryCode === 'function') ? global.ArpaPricing.getCountryCode() : 'CO';
    scope.querySelectorAll('select option[value="CLABE"]').forEach(function (opt) {
      var esMx = country === 'MX';
      var elegida = opt.parentNode && opt.parentNode.value === 'CLABE';
      opt.hidden = !esMx && !elegida;
      opt.disabled = !esMx && !elegida;
    });
  }

  function refreshDocTypeLabel(preferredView) {
    var el = document.getElementById('doc-type-label');
    if (!el) return;
    var view = resolveCurrentView(preferredView);
    if (pdfDocLang === 'en' && pdfEnglishState && PDF_DOC_TITLES_EN[pdfEnglishState.viewKey]) {
      el.textContent = PDF_DOC_TITLES_EN[pdfEnglishState.viewKey];
      return;
    }
    var key = DOC_TYPE_KEYS[view] || DOC_TYPE_KEYS.formato;
    el.setAttribute('data-i18n', key);
    el.textContent = chipDocTypeText(t(key));
  }

  function wrapFunction(name, afterFn) {
    function attempt() {
      if (typeof global[name] !== 'function') return false;
      if (global[name].__arpaI18nWrapped) return true;
      var original = global[name];
      global[name] = function () {
        var result = original.apply(this, arguments);
        if (typeof afterFn === 'function') afterFn();
        return result;
      };
      global[name].__arpaI18nWrapped = true;
      return true;
    }
    if (attempt()) return;
    var retries = 0;
    (function retry() {
      if (attempt() || retries > 40) return;
      retries += 1;
      setTimeout(retry, 50);
    })();
  }

  function wrapExternalFunctions() {
    wrapFunction('applyUserSettingsToUI', refreshBrandTexts);
  }

  function patchShowView() {
    if (!global.ArpaViews || typeof global.ArpaViews.showView !== 'function') return;
    if (global.ArpaViews.showView.__arpaI18nWrapped) return;
    var original = global.ArpaViews.showView;
    global.ArpaViews.showView = function (view, btn) {
      original.call(this, view, btn);
      refreshDocTypeLabel();
    };
    global.ArpaViews.showView.__arpaI18nWrapped = true;

    if (typeof global.ArpaViews.openHistorialView === 'function' && !global.ArpaViews.openHistorialView.__arpaI18nWrapped) {
      var origHist = global.ArpaViews.openHistorialView;
      global.ArpaViews.openHistorialView = function (btn) {
        origHist.call(this, btn);
        refreshDocTypeLabel();
      };
      global.ArpaViews.openHistorialView.__arpaI18nWrapped = true;
    }
  }

  function init() {
    captureDefaults();
    supplementSpanishKeys();
    supplementLabKeys();
    registerWarrantyKeys();
    // La garantía depende del oficio: al cambiarlo se vuelven a pintar los textos.
    global.addEventListener('arpa-active-oficio-changed', function () {
      apply(currentLang);
    });
    currentLang = readStoredLang();
    bindLangSwitch();
    bindDocLangSetting();
    apply(currentLang);
    setTimeout(function () {
      wrapExternalFunctions();
      refreshBrandTexts();
      refreshDocTypeLabel();
    }, 0);
    global.addEventListener('load', function () {
      patchShowView();
      refreshBrandTexts();
      refreshDocTypeLabel();
    });
  }

  global.ArpaI18n = {
    getLang: getLang,
    setLang: setLang,
    apply: apply,
    t: t,
    translateIn: translateIn,
    init: init,
    refreshDocTypeLabel: refreshDocTypeLabel,
    refreshBrandTexts: refreshBrandTexts,
    preparePdfSpanish: preparePdfSpanish,
    restorePdfSpanish: restorePdfSpanish,
    applyCountryLabels: applyCountryLabels,
    preparePdfDocument: preparePdfDocument,
    restorePdfDocument: restorePdfDocument,
    getDocLang: getDocLang,
    setDocLang: setDocLang,
    KEY_COUNT: Object.keys(I18N_EN).length
  };

  // Idioma del documento para el cliente (PDF + mensaje de WhatsApp). Ver bloque "PDF en inglés".
  global.ArpaDocLang = {
    get: getDocLang,
    set: setDocLang,
    isEnglish: isEnglishDoc,
    text: docText,
    date: docDate,
    taxLabel: docTaxLabel,
    shareMessage: docShareMessage
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})(window);
