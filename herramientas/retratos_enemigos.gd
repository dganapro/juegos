extends Node
## Retratos de los enemigos para la web, con el sol de cara (copiar a godot/tools con su escena).
func _ready() -> void:
	process_mode = Node.PROCESS_MODE_ALWAYS
	var out: String = OS.get_cmdline_user_args()[0]
	Settings.squad_size = 0
	Settings.adaptive = false
	Settings.quality_auto = false
	Settings.quality = Settings.Quality.HIGH
	Settings.comic_style = true
	Settings.neon_night = false
	Settings.visor_filter = false
	var main: Node = (load("res://scenes/Main.tscn") as PackedScene).instantiate()
	add_child(main)
	await _wait(3)
	Settings._apply_graphics()
	Settings.apply_to_scene(main)
	var hud := main.get_node("HUD") as HUD
	hud.hangar_screen.close(true)
	for l: Node in main.find_children("*", "CanvasLayer", true, false):
		(l as CanvasLayer).visible = false
	get_tree().paused = false
	(main.get_node("GV3") as Node3D).global_position = Vector3(-90, 0, 90)
	for d: Node in get_tree().get_nodes_in_group(&"enemies"):
		d.queue_free()
	(main.get_node("WaveDirector") as Node).process_mode = Node.PROCESS_MODE_DISABLED
	await _wait(30)
	var cam := Camera3D.new()
	main.add_child(cam)
	cam.make_current()
	var at := Vector3(3.0, 0.0, -14.0)
	# id, altura del suelo, giro del enemigo respecto a la cámara, distancia (× alto), alto de cámara, punto de mira, fov, pose
	for s: Array in [["runner", 0.0, 28.0, 1.75, 0.35, 0.50, 40.0, "carrera"], ["spitter", 0.0, -30.0, 1.75, 0.3, 0.52, 40.0, "frente"],
			["guard", 0.0, 58.0, 1.7, 0.3, 0.50, 42.0, "frente"], ["brute", 0.0, 24.0, 2.0, 0.2, 0.62, 44.0, "golpe"], ["drone", 5.0, 30.0, 2.9, -0.2, 0.3, 46.0, "frente"]]:
		var z := Zombie.create(load("res://data/zombies/%s.tres" % s[0]))
		main.add_child(z)
		z.activate(at)
		z.process_mode = Node.PROCESS_MODE_DISABLED
		z.global_position = at + Vector3.UP * float(s[1])
		z._scale_var = 1.0
		z._visual.scale = Vector3.ONE
		z.rotation.y = deg_to_rad(135.0 + float(s[2]))
		z._phase = 0.9
		z.velocity = Vector3.ZERO
		z._set_state(Zombie.Z.CHASE)
		if s[7] == "carrera":
			z.velocity = -z.global_basis.z * z.data.move_speed
		elif s[7] == "golpe":
			z._set_state(Zombie.Z.WINDUP)
			z._state_t = z._windup_time()
		for k: int in 40:
			z._animate(1.0 / 60.0 if z.velocity == Vector3.ZERO else 0.004)
		var h: float = z.data.height
		var c: Vector3 = z.global_position
		cam.fov = s[6]
		cam.look_at_from_position(c + Vector3(-0.707, 0.0, 0.707) * h * float(s[3]) + Vector3.UP * h * float(s[4]), c + Vector3.UP * h * float(s[5]))
		for i: int in 5:
			await get_tree().process_frame
		await RenderingServer.frame_post_draw
		get_viewport().get_texture().get_image().save_png("%s/%s.png" % [out, s[0]])
		z.queue_free()
	get_tree().quit()

func _wait(n: int) -> void:
	RenderingServer.render_loop_enabled = false   # exige --fixed-fps
	for i: int in n:
		await get_tree().process_frame
	RenderingServer.render_loop_enabled = true
